import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiPropertyOptional({
    example: 'Understanding Newton Laws of Motion',
    description: 'Optional conversation title',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}
