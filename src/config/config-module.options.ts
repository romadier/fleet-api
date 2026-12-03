import { ConfigModuleOptions } from '@nestjs/config';
import { validationSchema } from './env.validation';

/** Shared by the API and the audit worker, which run as separate processes. */
export const configModuleOptions: ConfigModuleOptions = {
  isGlobal: true,
  validationSchema,
};
