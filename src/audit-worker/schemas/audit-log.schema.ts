import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({ collection: 'audit_logs', versionKey: false })
export class AuditLog {
  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  path: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  query: Record<string, unknown>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  body: unknown;

  @Prop({ required: true, index: true })
  statusCode: number;

  @Prop({ required: true })
  durationMs: number;

  @Prop({ type: Number, default: null, index: true })
  userId: number | null;

  @Prop({ type: String, default: null })
  ip: string | null;

  @Prop({ type: String, default: null })
  userAgent: string | null;

  @Prop({ required: true })
  occurredAt: Date;
}

export type AuditLogDocument = HydratedDocument<AuditLog>;

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
