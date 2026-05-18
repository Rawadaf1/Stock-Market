import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type StockDocument = Stock & Document;

@Schema({ timestamps: true })
export class Stock {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  declare ticker: string;

  @Prop({ required: true, trim: true })
  declare companyName: string;

  @Prop({ required: true, trim: true })
  declare sector: string;

  @Prop({ required: true, min: 0 })
  declare currentPrice: number;

  @Prop({ default: '' })
  declare description: string;

  @Prop({ default: true })
  declare isListed: boolean;
}

export const StockSchema = SchemaFactory.createForClass(Stock);

StockSchema.index({ sector: 1 });
StockSchema.index({ isListed: 1 });
StockSchema.index({ isListed: 1, sector: 1, ticker: 1 });
StockSchema.index({ isListed: 1, ticker: 1 });
