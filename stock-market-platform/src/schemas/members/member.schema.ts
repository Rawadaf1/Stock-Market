import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { MemberStatus } from '../../types/index';

export type MemberDocument = Member & Document;

@Schema({ timestamps: true })
export class Member {
  @Prop({ required: true, trim: true })
  declare fullName: string;

  @Prop({ required: true, unique: true, lowercase: true })
  declare email: string;

  @Prop({ required: true, unique: true })
  declare nationalId: string;

  @Prop({ required: true })
  declare dateOfBirth: Date;

  @Prop({ default: null })
  declare password: string;

  @Prop({ default: false })
  declare isEmailVerified: boolean;

  @Prop({ default: null })
  declare otp: string;

  @Prop({ default: null })
  declare otpCreatedAt: Date;

  @Prop({ default: 0 })
  declare walletBalance: number;

  @Prop({ default: 0 })
  declare walletBalanceCents: number;

  @Prop({ default: null })
  declare lastDepositAt: Date;

  @Prop({ default: MemberStatus.ACTIVE, enum: MemberStatus })
  declare status: MemberStatus;

  @Prop({ default: null })
  declare suspensionReason: string;
}

export const MemberSchema = SchemaFactory.createForClass(Member);

MemberSchema.index({ status: 1 });
MemberSchema.index({ status: 1, createdAt: -1 });
MemberSchema.index({ createdAt: -1 });
MemberSchema.index({ walletBalanceCents: 1 });
MemberSchema.index({ isEmailVerified: 1, email: 1 });
MemberSchema.index({ isEmailVerified: 1, nationalId: 1 });
