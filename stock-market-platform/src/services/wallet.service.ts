import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { TransactionStatus, TransactionType } from '../types/index';
import { fromCents, normalizePagination, toCents } from '../utils/index';
import {
  ConfirmDepositDto,
  DepositDto,
  ManualAdjustDto,
  ReviewWithdrawalDto,
  TransactionQueryDto,
  WithdrawDto,
} from '../dto/wallet/wallet.dto';
import { Transaction, TransactionDocument } from '../schemas/wallet/transaction.schema';

@Injectable()
export class WalletService {
  constructor(
    @InjectConnection() private connection: Connection,
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    @InjectModel(Transaction.name) private txModel: Model<TransactionDocument>,
    private config: ConfigService,
    private notifications: KafkaProducerService,
  ) {}

  private getPaymentSignature(
    paymentReference: string,
    amountCents: number,
    status: 'succeeded' | 'failed',
  ): string {
    return createHmac('sha256', this.config.getOrThrow<string>('PAYMENT_SIMULATOR_SECRET'))
      .update(`${paymentReference}:${amountCents}:${status}`)
      .digest('hex');
  }

  private isValidPaymentSignature(
    paymentReference: string,
    amountCents: number,
    status: 'succeeded' | 'failed',
    signature: string,
  ): boolean {
    const expected = Buffer.from(this.getPaymentSignature(paymentReference, amountCents, status));
    const received = Buffer.from(signature);

    return expected.length === received.length && timingSafeEqual(expected, received);
  }

  private getMemberBalanceCents(member: MemberDocument): number {
    return typeof member.walletBalanceCents === 'number'
      ? member.walletBalanceCents
      : toCents(member.walletBalance ?? 0);
  }

  private async syncMemberBalanceCents(
    member: MemberDocument,
    session?: ClientSession,
  ): Promise<number> {
    const walletBalanceCents = this.getMemberBalanceCents(member);

    if (member.walletBalanceCents !== walletBalanceCents) {
      await this.memberModel.updateOne(
        { _id: member._id },
        {
          walletBalanceCents,
          walletBalance: fromCents(walletBalanceCents),
        },
        { session },
      );
    }

    return walletBalanceCents;
  }

  async deposit(memberId: string, dto: DepositDto) {
    const member = await this.memberModel.findById(memberId);
    if (!member) throw new NotFoundException('Member not found');

    const amountCents = toCents(dto.amount);
    const paymentReference = `sim_${randomUUID()}`;
    const [tx] = await this.txModel.create([
      {
        memberId: new Types.ObjectId(memberId),
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.PENDING,
        amount: fromCents(amountCents),
        amountCents,
        paymentReference,
        note: 'Simulated payment pending confirmation',
      },
    ]);

    return {
      transaction: tx,
      paymentReference,
      paymentStatus: 'pending',
      confirmationSignature: this.getPaymentSignature(paymentReference, amountCents, 'succeeded'),
    };
  }

  async confirmDeposit(dto: ConfirmDepositDto) {
    const tx = await this.txModel.findOne({
      paymentReference: dto.paymentReference,
      type: TransactionType.DEPOSIT,
    });

    if (!tx) throw new NotFoundException('Deposit transaction not found');
    if (tx.status !== TransactionStatus.PENDING) {
      throw new ConflictException('Deposit transaction already processed');
    }
    if (
      !this.isValidPaymentSignature(tx.paymentReference, tx.amountCents, dto.status, dto.signature)
    ) {
      throw new BadRequestException('Invalid payment callback signature');
    }

    let memberEmail = '';
    let newBalanceCents = 0;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const pendingTx = await this.txModel
          .findOne({
            _id: tx._id,
            status: TransactionStatus.PENDING,
          })
          .session(session);
        if (!pendingTx) throw new ConflictException('Deposit transaction already processed');

        const member = await this.memberModel.findById(pendingTx.memberId).session(session);
        if (!member) throw new NotFoundException('Member not found');

        memberEmail = member.email;

        if (dto.status === 'failed') {
          const result = await this.txModel.updateOne(
            { _id: pendingTx._id, status: TransactionStatus.PENDING },
            {
              status: TransactionStatus.FAILED,
              reviewedAt: new Date(),
              note: 'Simulated payment failed',
            },
            { session },
          );
          if (result.matchedCount !== 1) {
            throw new ConflictException('Deposit transaction already processed');
          }
          return;
        }

        await this.syncMemberBalanceCents(member, session);
        const updatedMember = await this.memberModel.findOneAndUpdate(
          {
            _id: member._id,
          },
          {
            $inc: { walletBalanceCents: pendingTx.amountCents },
            $set: { lastDepositAt: new Date() },
          },
          { returnDocument: 'after', session },
        );
        if (!updatedMember) throw new NotFoundException('Member not found');

        newBalanceCents = this.getMemberBalanceCents(updatedMember);
        await this.memberModel.updateOne(
          { _id: updatedMember._id },
          { walletBalance: fromCents(newBalanceCents) },
          { session },
        );

        const result = await this.txModel.updateOne(
          { _id: pendingTx._id, status: TransactionStatus.PENDING },
          {
            status: TransactionStatus.COMPLETED,
            reviewedAt: new Date(),
            note: 'Simulated payment confirmed',
          },
          { session },
        );
        if (result.matchedCount !== 1) {
          throw new ConflictException('Deposit transaction already processed');
        }
      });
    } finally {
      await session.endSession();
    }

    if (dto.status === 'succeeded') {
      await this.notifications.sendWalletCredit({
        email: memberEmail,
        amount: tx.amount,
        balance: fromCents(newBalanceCents),
      });
    }

    return {
      message:
        dto.status === 'succeeded'
          ? 'Deposit confirmed and wallet credited'
          : 'Deposit payment failed',
    };
  }

  async requestWithdrawal(memberId: string, dto: WithdrawDto) {
    const member = await this.memberModel.findById(memberId);
    if (!member) throw new NotFoundException('Member not found');

    const holdHours = Number(this.config.getOrThrow<string>('WITHDRAWAL_HOLD_HOURS'));
    if (member.lastDepositAt) {
      const hoursSinceDeposit = (Date.now() - member.lastDepositAt.getTime()) / 1000 / 3600;
      if (hoursSinceDeposit < holdHours) {
        throw new BadRequestException(
          `Withdrawals are locked for ${holdHours} hours after a deposit`,
        );
      }
    }

    const amountCents = toCents(dto.amount);
    const walletBalanceCents = await this.syncMemberBalanceCents(member);

    if (walletBalanceCents < amountCents) {
      throw new BadRequestException('Insufficient wallet balance');
    }

    const [tx] = await this.txModel.create([
      {
        memberId: new Types.ObjectId(memberId),
        type: TransactionType.WITHDRAWAL,
        status: TransactionStatus.PENDING,
        amount: fromCents(amountCents),
        amountCents,
      },
    ]);

    return { transaction: tx, message: 'Withdrawal request submitted for review' };
  }

  async reviewWithdrawal(txId: string, dto: ReviewWithdrawalDto, cmsUserId: string) {
    let memberEmail = '';
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const tx = await this.txModel.findById(txId).session(session);
        if (!tx) throw new NotFoundException('Transaction not found');
        if (tx.type !== TransactionType.WITHDRAWAL) {
          throw new BadRequestException('Not a withdrawal transaction');
        }
        if (tx.status !== TransactionStatus.PENDING) {
          throw new BadRequestException('Transaction already reviewed');
        }

        const member = await this.memberModel.findById(tx.memberId).session(session);
        if (!member) throw new NotFoundException('Member not found');
        memberEmail = member.email;

        if (dto.action === 'approved') {
          await this.syncMemberBalanceCents(member, session);
          const updatedMember = await this.memberModel.findOneAndUpdate(
            {
              _id: member._id,
              walletBalanceCents: { $gte: tx.amountCents },
            },
            { $inc: { walletBalanceCents: -tx.amountCents } },
            { returnDocument: 'after', session },
          );
          if (!updatedMember) throw new BadRequestException('Member has insufficient balance');

          await this.memberModel.updateOne(
            { _id: updatedMember._id },
            { walletBalance: fromCents(this.getMemberBalanceCents(updatedMember)) },
            { session },
          );
        }

        const result = await this.txModel.updateOne(
          { _id: tx._id, status: TransactionStatus.PENDING },
          {
            status:
              dto.action === 'approved' ? TransactionStatus.APPROVED : TransactionStatus.REJECTED,
            processedBy: new Types.ObjectId(cmsUserId),
            note: dto.note,
            reviewedAt: new Date(),
          },
          { session },
        );
        if (result.matchedCount !== 1) {
          throw new BadRequestException('Transaction already reviewed');
        }
      });
    } finally {
      await session.endSession();
    }

    await this.notifications.sendWithdrawalReview({
      email: memberEmail,
      status: dto.action,
      amount: fromCents((await this.txModel.findById(txId).lean())?.amountCents ?? 0),
      note: dto.note,
    });

    return { message: `Withdrawal ${dto.action}` };
  }

  async getTransactionHistory(memberId: string, query: TransactionQueryDto) {
    const { page, limit, skip } = normalizePagination(query);

    const filter: Record<string, unknown> = { memberId: new Types.ObjectId(memberId) };

    if (query.type) filter['type'] = query.type;
    if (query.from || query.to) {
      filter['createdAt'] = {};
      if (query.from) (filter['createdAt'] as Record<string, Date>)['$gte'] = new Date(query.from);
      if (query.to) (filter['createdAt'] as Record<string, Date>)['$lte'] = new Date(query.to);
    }

    const [data, total] = await Promise.all([
      this.txModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      this.txModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }

  async getPendingWithdrawals(query: { page?: number; limit?: number }) {
    const { page, limit, skip } = normalizePagination(query);
    const filter = { type: TransactionType.WITHDRAWAL, status: TransactionStatus.PENDING };

    const [data, total] = await Promise.all([
      this.txModel
        .find(filter)
        .populate('memberId', 'fullName email walletBalance walletBalanceCents')
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.txModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }

  async manualAdjust(memberId: string, dto: ManualAdjustDto, cmsUserId: string) {
    const amountCents = toCents(dto.amount);
    let newBalanceCents = 0;
    let tx: TransactionDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const member = await this.memberModel.findById(memberId).session(session);
        if (!member) throw new NotFoundException('Member not found');

        await this.syncMemberBalanceCents(member, session);
        const updatedMember = await this.memberModel.findByIdAndUpdate(
          memberId,
          { $inc: { walletBalanceCents: amountCents } },
          { returnDocument: 'after', session },
        );
        if (!updatedMember) throw new NotFoundException('Member not found');

        newBalanceCents = this.getMemberBalanceCents(updatedMember);
        await this.memberModel.updateOne(
          { _id: updatedMember._id },
          { walletBalance: fromCents(newBalanceCents) },
          { session },
        );

        [tx] = await this.txModel.create(
          [
            {
              memberId: new Types.ObjectId(memberId),
              type: TransactionType.MANUAL_ADJUSTMENT,
              status: TransactionStatus.COMPLETED,
              amount: fromCents(amountCents),
              amountCents,
              note: dto.justification,
              processedBy: new Types.ObjectId(cmsUserId),
              reviewedAt: new Date(),
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    return { transaction: tx, newBalance: fromCents(newBalanceCents) };
  }

  async getBalance(memberId: string) {
    const member = await this.memberModel.findById(memberId);
    if (!member) throw new NotFoundException('Member not found');
    const balanceCents = await this.syncMemberBalanceCents(member);
    return { balance: fromCents(balanceCents) };
  }

  async countPendingWithdrawals(): Promise<number> {
    return this.txModel.countDocuments({
      type: TransactionType.WITHDRAWAL,
      status: TransactionStatus.PENDING,
    });
  }
}
