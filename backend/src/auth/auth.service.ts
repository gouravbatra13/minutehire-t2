import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../users/entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { LoginDto } from './dto/login.dto';

interface RefreshJwtPayload {
  sub: string;
  jti: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    if (this.configService.get<string>('NODE_ENV') === 'production') {
      const access = this.configService.get<string>('JWT_ACCESS_SECRET')?.trim();
      const refresh = this.configService.get<string>('JWT_REFRESH_SECRET')?.trim();
      if (
        !access ||
        !refresh ||
        access.includes('replace-with') ||
        refresh.includes('replace-with')
      ) {
        throw new Error(
          'Production JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be explicitly configured.',
        );
      }
    }
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();

    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueTokenPair(user);

    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    };
  }

  async refresh(refreshToken: string) {
    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'dev-refresh-secret-change-in-production';

    let payload: RefreshJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(
        refreshToken,
        { secret: refreshSecret },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const storedToken = await this.refreshTokensRepository.findOne({
      where: { id: payload.jti },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token not recognized');
    }

    if (storedToken.revokedAt !== null) {
      // Reuse detection: revoke all active tokens for this user
      await this.refreshTokensRepository.update(
        { userId: storedToken.userId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (storedToken.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const matches = await bcrypt.compare(refreshToken, storedToken.tokenHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.usersRepository.findOne({
      where: { id: storedToken.userId },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or not found');
    }

    // Rotate: revoke old refresh token and issue a new pair
    storedToken.revokedAt = new Date();
    await this.refreshTokensRepository.save(storedToken);

    const tokens = await this.issueTokenPair(user);
    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const refreshSecret =
        this.configService.get<string>('JWT_REFRESH_SECRET') ||
        'dev-refresh-secret-change-in-production';
      try {
        const payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(
          refreshToken,
          { secret: refreshSecret },
        );
        if (payload.sub === userId) {
          await this.refreshTokensRepository.update(
            { id: payload.jti, userId, revokedAt: IsNull() },
            { revokedAt: new Date() },
          );
          return { message: 'Logged out successfully' };
        }
      } catch {
        // Fall through to revoking user's active tokens
      }
    }

    await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  private async issueTokenPair(user: User) {
    const accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ||
      'dev-access-secret-change-in-production';
    const accessExpiresIn =
      this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m';

    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'dev-refresh-secret-change-in-production';
    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      {
        secret: accessSecret,
        expiresIn: accessExpiresIn,
      },
    );

    const tokenId = uuidv4();
    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        jti: tokenId,
      },
      {
        secret: refreshSecret,
        expiresIn: refreshExpiresIn,
      },
    );

    const tokenHash = await bcrypt.hash(refreshToken, 10);
    const expiresAt = this.computeExpiryDate(refreshExpiresIn);

    const refreshEntity = this.refreshTokensRepository.create({
      id: tokenId,
      userId: user.id,
      tokenHash,
      expiresAt,
      revokedAt: null,
    });
    await this.refreshTokensRepository.save(refreshEntity);

    return {
      accessToken,
      refreshToken,
    };
  }

  private computeExpiryDate(duration: string): Date {
    const match = /^(\d+)([smhd])$/.exec(duration.trim());
    const now = Date.now();
    if (!match) {
      return new Date(now + 7 * 24 * 60 * 60 * 1000);
    }
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return new Date(now + value * multipliers[unit]);
  }
}
