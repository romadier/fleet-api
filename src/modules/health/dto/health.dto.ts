export class LivenessDto {
  /** @example ok */
  status: 'ok';
}

export class DependencyChecksDto {
  /** Required: without the database no route works. @example up */
  database: 'up' | 'down';

  /** Optional: without Redis, queries go straight to the database. @example up */
  cache: 'up' | 'down';

  /** Optional: without RabbitMQ, requests are served but not audited. @example up */
  auditQueue: 'up' | 'down';
}

export class ReadinessDto {
  /**
   * "ok": everything is up. "degraded": an optional dependency is down and
   * the API still serves requests. "unavailable": the database is down.
   * @example ok
   */
  status: 'ok' | 'degraded' | 'unavailable';

  checks: DependencyChecksDto;
}
