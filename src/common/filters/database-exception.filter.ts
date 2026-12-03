import { ArgumentsHost, Catch, ConflictException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

const SQL_SERVER_ERROR = {
  UNIQUE_CONSTRAINT: 2627,
  UNIQUE_INDEX: 2601,
  FOREIGN_KEY: 547,
} as const;

// Safety net for constraint violations that slip past the service checks,
// e.g. two concurrent requests creating the same license plate.
@Catch(QueryFailedError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  override catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const { number: code } = exception.driverError as { number?: number };

    switch (code) {
      case SQL_SERVER_ERROR.UNIQUE_CONSTRAINT:
      case SQL_SERVER_ERROR.UNIQUE_INDEX:
        return super.catch(
          new ConflictException('Resource already exists'),
          host,
        );
      case SQL_SERVER_ERROR.FOREIGN_KEY:
        return super.catch(
          new ConflictException('Operation conflicts with related records'),
          host,
        );
      default:
        return super.catch(exception, host);
    }
  }
}
