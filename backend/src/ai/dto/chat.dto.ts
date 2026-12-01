import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AiChatDto {
  @ApiProperty({
    example: 'Explain the Pythagorean theorem with an example.',
    description: 'User prompt or transcribed voice message',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Message cannot be empty' })
  @MaxLength(4000)
  message: string;

  @ApiPropertyOptional({
    description: 'Existing conversation ID to continue; if omitted, a new conversation is created',
  })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
