import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const PASSWORD = 'correct-password';

  let authService: AuthService;
  let usersService: { findByNicknameWithPasswordHash: jest.Mock };
  let jwtService: { signAsync: jest.Mock };
  let user: User;

  beforeAll(async () => {
    user = Object.assign(new User(), {
      id: 1,
      nickname: 'aivacol',
      // A low cost keeps the test fast; the cost is stored inside the hash.
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    });
  });

  beforeEach(async () => {
    usersService = { findByNicknameWithPasswordHash: jest.fn() };
    jwtService = { signAsync: jest.fn().mockResolvedValue('signed-token') };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { getOrThrow: jest.fn().mockReturnValue('1h') },
        },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  it('returns an access token when the credentials are valid', async () => {
    usersService.findByNicknameWithPasswordHash.mockResolvedValue(user);

    const result = await authService.login({
      nickname: 'aivacol',
      password: PASSWORD,
    });

    expect(result).toEqual({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
      expiresIn: '1h',
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 1,
      nickname: 'aivacol',
    });
  });

  it('rejects a wrong password', async () => {
    usersService.findByNicknameWithPasswordHash.mockResolvedValue(user);

    await expect(
      authService.login({ nickname: 'aivacol', password: 'wrong-password' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('rejects an unknown nickname with the same error as a wrong password', async () => {
    usersService.findByNicknameWithPasswordHash.mockResolvedValue(null);

    await expect(
      authService.login({ nickname: 'unknown', password: PASSWORD }),
    ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });
});
