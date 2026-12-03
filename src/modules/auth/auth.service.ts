import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

export interface AccessTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}

// Hash of a random value, compared when the user does not exist so that
// both failure paths take the same time and nicknames cannot be guessed.
const DUMMY_PASSWORD_HASH =
  '$2b$10$Hrksqu/zmevDna1r6YSnbOYZG9kk/xk7hzp/YeHIrF9Cs6KIfc2hS';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login({ nickname, password }: LoginDto): Promise<AccessTokenResponse> {
    const user =
      await this.usersService.findByNicknameWithPasswordHash(nickname);

    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = { sub: user.id, nickname: user.nickname };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn: this.configService.getOrThrow<string>('JWT_EXPIRES_IN'),
    };
  }
}
