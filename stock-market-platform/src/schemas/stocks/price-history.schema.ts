import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PriceHistoryDocument = PriceHistory & Document;

@Schema({ timestamps: true })
export class PriceHistory {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Stock', index: true })
  declare stockId: Types.ObjectId;

  @Prop({ required: true })
  declare price: number;

  @Prop({ required: true, default: () => new Date() })
  declare recordedAt: Date;
}

export const PriceHistorySchema = SchemaFactory.createForClass(PriceHistory);

PriceHistorySchema.index({ stockId: 1, recordedAt: -1 });
