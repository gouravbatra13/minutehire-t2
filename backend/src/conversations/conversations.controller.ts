import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ConversationsService } from './conversations.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/roles.guard';
import { Roles } from '../roles/roles.decorator';
import { Role } from '../roles/role.enum';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@ApiTags('Conversations')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Post()
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  @ApiOperation({ summary: 'Start a new AI conversation' })
  @ApiResponse({ status: 201, description: 'Conversation created' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateConversationDto,
  ) {
    return this.conversationsService.create(
      user.id,
      user.role as Role,
      dto.title,
    );
  }

  @Get()
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  @ApiOperation({ summary: 'List conversations (own for Student/Teacher, all for Admin)' })
  @ApiResponse({ status: 200, description: 'List of conversations' })
  async findAll(@CurrentUser() user: AuthUser) {
    return this.conversationsService.findAllForUser(
      user.id,
      user.role as Role,
    );
  }

  @Get(':id')
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  @ApiOperation({ summary: 'Get conversation details with full message history' })
  @ApiResponse({ status: 200, description: 'Conversation and messages' })
  @ApiResponse({ status: 403, description: 'Forbidden: Not conversation owner' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.conversationsService.findOneWithMessages(
      id,
      user.id,
      user.role as Role,
    );
  }

  @Post(':id/messages')
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Send message to conversation and get Gemini AI response' })
  @ApiResponse({ status: 201, description: 'User message and AI response saved' })
  @ApiResponse({ status: 403, description: 'Forbidden: Not conversation owner' })
  @ApiResponse({ status: 503, description: 'AI service unavailable' })
  async sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.conversationsService.sendMessageAndGetAiReply(
      id,
      user.id,
      user.role as Role,
      dto.content,
    );
  }
}
