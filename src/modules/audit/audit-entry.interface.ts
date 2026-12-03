export interface AuditEntry {
  method: string;
  path: string;
  query: Record<string, unknown>;
  body: unknown;
  statusCode: number;
  durationMs: number;
  userId: number | null;
  ip: string | null;
  userAgent: string | null;
  occurredAt: Date;
}
