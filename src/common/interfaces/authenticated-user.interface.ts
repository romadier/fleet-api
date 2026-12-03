import type { Request } from 'express';

export interface AuthenticatedUser {
  id: number;
  nickname: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}
