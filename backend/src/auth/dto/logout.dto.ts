import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class LogoutDto {
  @ApiPropertyOptional({
    description: 'Optional refresh token to revoke; if omitted, revokes all active sessions for the user',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
