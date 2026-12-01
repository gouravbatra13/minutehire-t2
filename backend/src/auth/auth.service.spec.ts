import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { Role } from '../roles/role.enum';

describe('AuthService', () => {
  let authService: AuthService;
  let usersRepo: any;
  let refreshRepo: any;
  let jwtService: jest.Mocked<JwtService>;
  let configService: ConfigService;

  beforeEach(() => {
    usersRepo = {
      createQueryBuilder: jest.fn(),
      findOne: jest.fn(),
    };
    refreshRepo = {
      create: jest.fn((x) => x),
      save: jest.fn(async (x) => x),
      findOne: jest.fn(),
      update: jest.fn(async () => ({})),
    };
    jwtService = {
      signAsync: jest.fn(async () => 'signed.jwt.token'),
      verifyAsync: jest.fn(),
    } as any;
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return 'test-access-secret';
        if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
        if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
        if (key === 'JWT_REFRESH_EXPIRES_IN') return '7d';
        return undefined;
      }),
    } as unknown as ConfigService;

    authService = new AuthService(
      usersRepo,
      refreshRepo,
      jwtService,
      configService,
    );
  });

  it('rejects login when user is not found', async () => {
    usersRepo.createQueryBuilder.mockReturnValue({
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    });

    await expect(
      authService.login({ email: 'missing@minutehire.com', password: 'Password1!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects login when user is deactivated', async () => {
    const hash = await bcrypt.hash('Password1!', 4);
    usersRepo.createQueryBuilder.mockReturnValue({
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'inactive@minutehire.com',
        password: hash,
        role: Role.STUDENT,
        isActive: false,
      }),
    });

    await expect(
      authService.login({ email: 'inactive@minutehire.com', password: 'Password1!' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('issues tokens on valid login', async () => {
    const hash = await bcrypt.hash('Student@123', 4);
    usersRepo.createQueryBuilder.mockReturnValue({
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'u1',
        name: 'Alex',
        email: 'student@minutehire.com',
        password: hash,
        role: Role.STUDENT,
        isActive: true,
        createdAt: new Date(),
      }),
    });

    const res = await authService.login({
      email: 'student@minutehire.com',
      password: 'Student@123',
    });

    expect(res.accessToken).toBe('signed.jwt.token');
    expect(res.refreshToken).toBe('signed.jwt.token');
    expect(res.user.role).toBe(Role.STUDENT);
    expect(refreshRepo.save).toHaveBeenCalledTimes(1);
  });
});
