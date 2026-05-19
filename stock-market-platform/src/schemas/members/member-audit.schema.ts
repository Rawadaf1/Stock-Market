import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { MemberAuditAction } from '../../types/index';

export type MemberAuditDocument = MemberAudit & Document;

@Schema({ timestamps: true })
export class MemberAudit {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Member', index: true })
  declare memberId: Types.ObjectId;

  @Prop({ required: true, enum: MemberAuditAction })
  declare action: MemberAuditAction;

  @Prop({ required: true })
  declare reason: string;

  @Prop({ required: true, type: Types.ObjectId, ref: 'CmsUser', index: true })
  declare processedBy: Types.ObjectId;
}

export const MemberAuditSchema = SchemaFactory.createForClass(MemberAudit);

MemberAuditSchema.index({ memberId: 1, createdAt: -1 });
MemberAuditSchema.index({ action: 1, createdAt: -1 });
