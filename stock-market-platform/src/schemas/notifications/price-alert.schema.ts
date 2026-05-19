import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PriceAlertDocument = PriceAlert & Document;

@Schema({ timestamps: true })
export class PriceAlert {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Member', index: true })
  declare memberId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'Stock', index: true })
  declare stockId: Types.ObjectId;

  @Prop({ required: true })
  declare targetPrice: number;

  @Prop({ default: false })
  declare triggered: boolean;

  @Prop({ default: null })
  declare triggeredAt: Date;
}

export const PriceAlertSchema = SchemaFactory.createForClass(PriceAlert);

PriceAlertSchema.index({ stockId: 1, triggered: 1 });
PriceAlertSchema.index({ memberId: 1, createdAt: -1 });
PriceAlertSchema.index({ stockId: 1, triggered: 1, targetPrice: 1 });
