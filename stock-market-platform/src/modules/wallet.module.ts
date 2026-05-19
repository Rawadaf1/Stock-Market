import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WalletController } from '../controllers/wallet.controller';
import { WalletService } from '../services/wallet.service';
import { Transaction, TransactionSchema } from '../schemas/wallet/transaction.schema';
import { Member, MemberSchema } from '../schemas/members/member.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Transaction.name, schema: TransactionSchema },
      { name: Member.name, schema: MemberSchema },
    ]),
    // KafkaProducerService available globally via KafkaModule
  ],
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService, MongooseModule],
})
export class WalletModule {}
