import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { CmsRole } from '../../types/index';

export type CmsUserDocument = CmsUser & Document;

@Schema({ timestamps: true })
export class CmsUser {
  @Prop({ required: true, trim: true })
  declare fullName: string;

  @Prop({ required: true, unique: true, lowercase: true })
  declare email: string;

  @Prop({ required: true })
  declare password: string;

  @Prop({ required: true, enum: CmsRole })
  declare role: CmsRole;

  @Prop({ default: true })
  declare isActive: boolean;
}

export const CmsUserSchema = SchemaFactory.createForClass(CmsUser);

CmsUserSchema.index({ role: 1 });
CmsUserSchema.index({ createdAt: -1 });
