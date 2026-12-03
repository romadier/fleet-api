/** Injection token of the RabbitMQ client that publishes audit entries. */
export const AUDIT_CLIENT = 'AUDIT_CLIENT';

/** Durable queue between the API (publisher) and the audit worker (consumer). */
export const AUDIT_QUEUE = 'audit_logs';

/** Event pattern of a recorded request. */
export const AUDIT_LOG_CREATED = 'audit_log.created';
