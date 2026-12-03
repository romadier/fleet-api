import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthenticatedRequest } from '../../../common/interfaces/authenticated-user.interface';
import { JwtAuthGuard } from './jwt-auth.guard';

function createContext(
  request: Partial<AuthenticatedRequest>,
): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function requestWithAuthorization(
  authorization?: string,
): Partial<AuthenticatedRequest> {
  return { headers: { authorization } } as Partial<AuthenticatedRequest>;
}

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let jwtService: { verifyAsync: jest.Mock };
  let reflector: { getAllAndOverride: jest.Mock };

  beforeEach(() => {
    jwtService = { verifyAsync: jest.fn() };
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    guard = new JwtAuthGuard(
      jwtService as unknown as JwtService,
      reflector as unknown as Reflector,
    );
  });

  it('allows public routes without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    await expect(
      guard.canActivate(createContext(requestWithAuthorization())),
    ).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects a request without the Authorization header', async () => {
    await expect(
      guard.canActivate(createContext(requestWithAuthorization())),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an Authorization header that is not a Bearer token', async () => {
    await expect(
      guard.canActivate(createContext(requestWithAuthorization('Basic abc'))),
    ).rejects.toThrow(UnauthorizedException);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('accepts the Bearer scheme in any letter case', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 1, nickname: 'aivacol' });

    await expect(
      guard.canActivate(createContext(requestWithAuthorization('bearer good'))),
    ).resolves.toBe(true);
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('good');
  });

  it('rejects an invalid or expired token', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(
      guard.canActivate(createContext(requestWithAuthorization('Bearer bad'))),
    ).rejects.toThrow(
      new UnauthorizedException('Invalid or expired access token'),
    );
  });

  it('attaches the authenticated user to the request for a valid token', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 1, nickname: 'aivacol' });
    const request = requestWithAuthorization('Bearer good');

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('good');
    expect(request.user).toEqual({ id: 1, nickname: 'aivacol' });
  });
});
