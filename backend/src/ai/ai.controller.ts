import { Controller, Post, Body, UseGuards, Inject, forwardRef } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AiChatDto } from './dto/chat.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/roles.guard';
import { Roles } from '../roles/roles.decorator';
import { Role } from '../roles/role.enum';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ConversationsService } from '../conversations/conversations.service';

@ApiTags('AI')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(
    @Inject(forwardRef(() => ConversationsService))
    private readonly conversationsService: ConversationsService,
  ) {}

  @Post('chat')
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Send a prompt to Google Gemini AI (creates or continues a conversation)',
  })
  @ApiResponse({ status: 201, description: 'Returns conversationId, userMessage, and aiMessage' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 503, description: 'AI service unavailable' })
  async chat(@CurrentUser() user: AuthUser, @Body() dto: AiChatDto) {
    let conversationId = dto.conversationId;
    if (!conversationId) {
      const conv = await this.conversationsService.create(
        user.id,
        user.role as Role,
      );
      conversationId = conv.id;
    }

    return this.conversationsService.sendMessageAndGetAiReply(
      conversationId,
      user.id,
      user.role as Role,
      dto.message,
    );
  }
}
