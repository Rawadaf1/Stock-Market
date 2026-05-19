import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MembersController } from '../controllers/members.controller';
import { MembersService } from '../services/members.service';
import { Member, MemberSchema } from '../schemas/members/member.schema';
import { MemberAudit, MemberAuditSchema } from '../schemas/members/member-audit.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Member.name, schema: MemberSchema },
      { name: MemberAudit.name, schema: MemberAuditSchema },
    ]),
  ],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService, MongooseModule],
})
export class MembersModule {}
