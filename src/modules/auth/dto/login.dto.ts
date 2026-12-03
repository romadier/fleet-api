import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  /** @example aivacol */
  @IsString()
  @IsNotEmpty()
  nickname: string;

  /** @example Aivacol@123 */
  @IsString()
  @IsNotEmpty()
  password: string;
}
