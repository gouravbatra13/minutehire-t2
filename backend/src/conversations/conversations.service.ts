import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity';
import { Message, MessageSender } from './entities/message.entity';
import { Role } from '../roles/role.enum';
import { AiService } from '../ai/ai.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ActivityStatus } from '../activity-logs/entities/activity-log.entity';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationsRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messagesRepository: Repository<Message>,
    private readonly aiService: AiService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async create(userId: string, role: Role, title?: string) {
    const conversation = this.conversationsRepository.create({
      userId,
      role,
      title: title?.trim() || `New ${role.toLowerCase()} session`,
    });
    return this.conversationsRepository.save(conversation);
  }

  async findAllForUser(userId: string, role: Role) {
    if (role === Role.ADMIN) {
      return this.conversationsRepository.find({
        relations: ['user'],
        order: { updatedAt: 'DESC' },
      });
    }

    return this.conversationsRepository.find({
      where: { userId },
      order: { updatedAt: 'DESC' },
    });
  }

  async findOneWithMessages(
    conversationId: string,
    requesterId: string,
    requesterRole: Role,
  ) {
    const conversation = await this.conversationsRepository.findOne({
      where: { id: conversationId },
      relations: ['user'],
    });

    if (!conversation) {
      throw new NotFoundException(`Conversation ${conversationId} not found`);
    }

    if (requesterRole !== Role.ADMIN && conversation.userId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to access this conversation',
      );
    }

    const messages = await this.messagesRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    return {
      ...conversation,
      user: conversation.user
        ? {
            id: conversation.user.id,
            name: conversation.user.name,
            email: conversation.user.email,
            role: conversation.user.role,
          }
        : undefined,
      messages,
    };
  }

  async sendMessageAndGetAiReply(
    conversationId: string,
    userId: string,
    role: Role,
    content: string,
  ) {
    const conversation = await this.conversationsRepository.findOne({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new NotFoundException(`Conversation ${conversationId} not found`);
    }

    if (conversation.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to post to this conversation',
      );
    }

    const trimmedContent = content.trim();

    // Load recent conversation history before saving the new message
    const history = await this.messagesRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    // Save user message
    const userMessage = this.messagesRepository.create({
      conversationId,
      sender: MessageSender.USER,
      content: trimmedContent,
    });
    await this.messagesRepository.save(userMessage);

    // Update conversation title if it's the first message and still has a default title
    if (
      history.length === 0 &&
      conversation.title.startsWith('New ')
    ) {
      conversation.title =
        trimmedContent.length > 60
          ? `${trimmedContent.slice(0, 57)}...`
          : trimmedContent;
      await this.conversationsRepository.save(conversation);
    }

    const startedAt = Date.now();
    try {
      const aiResult = await this.aiService.generateResponse({
        role,
        userMessage: trimmedContent,
        history,
      });

      const aiMessage = this.messagesRepository.create({
        conversationId,
        sender: MessageSender.AI,
        content: aiResult.text,
        provider: aiResult.provider,
        model: aiResult.model,
      });
      await this.messagesRepository.save(aiMessage);

      // Touch updatedAt on conversation
      await this.conversationsRepository.update(conversationId, {
        updatedAt: new Date(),
      });

      await this.activityLogsService.createLog({
        userId,
        conversationId,
        role,
        userRequest: trimmedContent,
        aiResponse: aiResult.text,
        status: ActivityStatus.SUCCESS,
        provider: aiResult.provider,
        model: aiResult.model,
        latencyMs: aiResult.latencyMs,
      });

      return {
        conversationId,
        userMessage,
        aiMessage,
      };
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : 'AI service failure';

      await this.activityLogsService.createLog({
        userId,
        conversationId,
        role,
        userRequest: trimmedContent,
        aiResponse: null,
        status: ActivityStatus.FAILED,
        errorMessage: errMsg,
        latencyMs: Date.now() - startedAt,
      });

      throw error;
    }
  }
}
