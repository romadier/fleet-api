export class AccessTokenDto {
  /** JWT to send as "Authorization: Bearer <token>". */
  accessToken: string;

  /** @example Bearer */
  tokenType: 'Bearer';

  /** Token lifetime. @example 1h */
  expiresIn: string;
}
