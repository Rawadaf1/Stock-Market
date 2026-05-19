import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { TransactionType, TransactionStatus } from '../../types/index';

export type TransactionDocument = Transaction & Document;

@Schema({ timestamps: true })
export class Transaction {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Member', index: true })
  declare memberId: Types.ObjectId;

  @Prop({ required: true, enum: TransactionType })
  declare type: TransactionType;

  @Prop({ required: true, enum: TransactionStatus, default: TransactionStatus.PENDING })
  declare status: TransactionStatus;

  @Prop({ required: true })
  declare amount: number;

  @Prop({ required: true })
  declare amountCents: number;

  @Prop({ default: null })
  declare note: string;

  @Prop({ default: null })
  declare paymentReference: string;

  @Prop({ default: null })
  declare reviewedAt: Date;

  // Reference to order if applicable
  @Prop({ type: Types.ObjectId, ref: 'Order', default: null })
  declare orderId: Types.ObjectId;

  // For manual adjustments: who did it
  @Prop({ type: Types.ObjectId, ref: 'CmsUser', default: null })
  declare processedBy: Types.ObjectId;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);

TransactionSchema.index({ memberId: 1, type: 1 });
TransactionSchema.index({ memberId: 1, createdAt: -1 });
TransactionSchema.index({ memberId: 1, type: 1, createdAt: -1 });
TransactionSchema.index({ status: 1, type: 1 });
TransactionSchema.index({ type: 1, status: 1, createdAt: 1 });
TransactionSchema.index({ paymentReference: 1, status: 1 });
TransactionSchema.index(
  { paymentReference: 1 },
  {
    unique: true,
    partialFilterExpression: { paymentReference: { $type: 'string' } },
  },
);
