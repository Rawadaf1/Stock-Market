import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { MemberAuditAction, MemberStatus } from '../types/index';
import { MembersQueryDto, ReinstateMemberDto, SuspendMemberDto } from '../dto/members/members.dto';
import { MemberAudit, MemberAuditDocument } from '../schemas/members/member-audit.schema';
import { escapeRegExp, normalizePagination } from '../utils/index';
import { PaginationQueryDto } from '../dto/common/pagination-query.dto';

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    @InjectModel(MemberAudit.name) private memberAuditModel: Model<MemberAuditDocument>,
  ) {}

  async findAll(query: MembersQueryDto) {
    const { page, limit, skip } = normalizePagination(query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter['status'] = query.status;
    if (query.search) {
      const search = escapeRegExp(query.search.trim());
      filter['$or'] = [
        { fullName: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') },
        { nationalId: new RegExp(search, 'i') },
      ];
    }

    const [data, total] = await Promise.all([
      this.memberModel
        .find(filter)
        .select('-password -otp -otpCreatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.memberModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }

  async findOne(id: string): Promise<MemberDocument> {
    const member = await this.memberModel.findById(id).select('-password -otp -otpCreatedAt');
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  async suspend(id: string, dto: SuspendMemberDto, cmsUserId: string) {
    const member = await this.memberModel.findById(id);
    if (!member) throw new NotFoundException('Member not found');
    if (member.status === MemberStatus.SUSPENDED) {
      throw new BadRequestException('Member is already suspended');
    }

    const updated = await this.memberModel.findByIdAndUpdate(
      id,
      { status: MemberStatus.SUSPENDED, suspensionReason: dto.reason },
      { returnDocument: 'after' },
    );

    await this.memberAuditModel.create({
      memberId: new Types.ObjectId(id),
      action: MemberAuditAction.SUSPENDED,
      reason: dto.reason,
      processedBy: new Types.ObjectId(cmsUserId),
    });

    return updated;
  }

  async reinstate(id: string, dto: ReinstateMemberDto, cmsUserId: string) {
    const member = await this.memberModel.findById(id);
    if (!member) throw new NotFoundException('Member not found');
    if (member.status === MemberStatus.ACTIVE) {
      throw new BadRequestException('Member is already active');
    }

    const updated = await this.memberModel.findByIdAndUpdate(
      id,
      { status: MemberStatus.ACTIVE, suspensionReason: null },
      { returnDocument: 'after' },
    );

    await this.memberAuditModel.create({
      memberId: new Types.ObjectId(id),
      action: MemberAuditAction.REINSTATED,
      reason: dto.reason,
      processedBy: new Types.ObjectId(cmsUserId),
    });

    return updated;
  }

  async getProfile(memberId: string) {
    const member = await this.memberModel
      .findById(memberId)
      .select('-password -otp -otpCreatedAt')
      .lean();
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  async getTotalCount(): Promise<number> {
    return this.memberModel.countDocuments();
  }

  async getMonthOverMonthGrowth(): Promise<{
    thisMonth: number;
    lastMonth: number;
    growthRate: number;
  }> {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [thisMonth, lastMonth] = await Promise.all([
      this.memberModel.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      this.memberModel.countDocuments({
        createdAt: { $gte: startOfLastMonth, $lt: startOfThisMonth },
      }),
    ]);

    const growthRate = lastMonth === 0 ? 100 : ((thisMonth - lastMonth) / lastMonth) * 100;

    return { thisMonth, lastMonth, growthRate: Math.round(growthRate * 100) / 100 };
  }

  async getNegativeBalanceMembers() {
    return this.memberModel
      .find({ walletBalanceCents: { $lt: 0 } })
      .select('fullName email walletBalance walletBalanceCents')
      .lean();
  }

  async getAuditTrail(memberId: string, query: PaginationQueryDto) {
    const { page, limit, skip } = normalizePagination(query);
    const filter = { memberId: new Types.ObjectId(memberId) };
    const [data, total] = await Promise.all([
      this.memberAuditModel
        .find(filter)
        .populate('processedBy', 'fullName email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.memberAuditModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }
}
