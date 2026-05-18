import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type NegativeBalanceAlertDocument = NegativeBalanceAlert & Document;

@Schema({ _id: false })
export class NegativeBalanceAlertMember {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Member' })
  declare memberId: Types.ObjectId;

  @Prop({ required: true })
  declare fullName: string;

  @Prop({ required: true })
  declare email: string;

  @Prop({ required: true })
  declare walletBalance: number;

  @Prop({ required: true })
  declare walletBalanceCents: number;
}

export const NegativeBalanceAlertMemberSchema = SchemaFactory.createForClass(
  NegativeBalanceAlertMember,
);

@Schema({ timestamps: true })
export class NegativeBalanceAlert {
  @Prop({ required: true })
  declare key: string;

  @Prop({ required: true })
  declare refreshedAt: Date;

  @Prop({ required: true })
  declare count: number;

  @Prop({ required: true, type: [NegativeBalanceAlertMemberSchema], default: [] })
  declare members: NegativeBalanceAlertMember[];
}

export const NegativeBalanceAlertSchema = SchemaFactory.createForClass(NegativeBalanceAlert);

NegativeBalanceAlertSchema.index({ key: 1 }, { unique: true });
