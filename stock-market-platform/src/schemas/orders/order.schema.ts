import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { OrderType, OrderStatus } from '../../types/index';

export type OrderDocument = Order & Document;

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Member', index: true })
  declare memberId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Stock', index: true })
  declare stockId: Types.ObjectId;

  @Prop({ required: true, enum: OrderType })
  declare type: OrderType;

  @Prop({ required: true, enum: OrderStatus, default: OrderStatus.OPEN })
  declare status: OrderStatus;

  @Prop({ required: true, min: 1 })
  declare shares: number;

  @Prop({ required: true, min: 0 })
  declare remainingShares: number;

  @Prop({ required: true })
  declare pricePerShare: number;

  @Prop({ required: true })
  declare pricePerShareCents: number;

  @Prop({ required: true })
  declare totalAmount: number;

  @Prop({ required: true })
  declare totalAmountCents: number;

  // For sell orders: profit/loss
  @Prop({ default: null })
  declare profitLoss: number;

  @Prop({ default: null })
  declare profitLossCents: number;

  // Average buy price reference (for sell orders)
  @Prop({ default: null })
  declare avgBuyPrice: number;

  @Prop({ default: null })
  declare avgBuyPriceCents: number;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

OrderSchema.index({ memberId: 1, status: 1 });
OrderSchema.index({ memberId: 1, stockId: 1, status: 1 });
OrderSchema.index({ memberId: 1, createdAt: -1 });
OrderSchema.index({ memberId: 1, stockId: 1, type: 1, status: 1, createdAt: 1 });
OrderSchema.index({ memberId: 1, type: 1, status: 1, stockId: 1 });
OrderSchema.index({ stockId: 1, createdAt: -1 });
OrderSchema.index({ stockId: 1, createdAt: 1 });
OrderSchema.index({ stockId: 1, shares: 1 });
OrderSchema.index({ type: 1, createdAt: -1 });
OrderSchema.index({ type: 1, status: 1, stockId: 1 });
OrderSchema.index({ createdAt: -1, memberId: 1 });
