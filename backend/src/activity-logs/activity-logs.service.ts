import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLog, ActivityStatus } from './entities/activity-log.entity';
import { ActivityLogQueryDto } from './dto/activity-log-query.dto';
import { Role } from '../roles/role.enum';
import { User } from '../users/entities/user.entity';
import { Conversation } from '../conversations/entities/conversation.entity';

export interface CreateActivityLogParams {
  userId: string;
  conversationId: string | null;
  role: Role;
  userRequest: string;
  aiResponse: string | null;
  status: ActivityStatus;
  errorMessage?: string | null;
  provider?: string | null;
  model?: string | null;
  latencyMs?: number | null;
}

@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly logsRepository: Repository<ActivityLog>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Conversation)
    private readonly conversationsRepository: Repository<Conversation>,
  ) {}

  async createLog(params: CreateActivityLogParams): Promise<ActivityLog> {
    const log = this.logsRepository.create({
      userId: params.userId,
      conversationId: params.conversationId,
      role: params.role,
      userRequest: params.userRequest,
      aiResponse: params.aiResponse,
      status: params.status,
      errorMessage: params.errorMessage ?? null,
      provider: params.provider ?? null,
      model: params.model ?? null,
      latencyMs: params.latencyMs ?? null,
    });
    return this.logsRepository.save(log);
  }

  async findAllForAdmin(query: ActivityLogQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 15;
    const skip = (page - 1) * limit;

    const qb = this.logsRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.createdAt', 'DESC');

    if (query.role) {
      qb.andWhere('log.role = :role', { role: query.role });
    }

    if (query.userId) {
      qb.andWhere('log.userId = :userId', { userId: query.userId });
    }

    if (query.search && query.search.trim().length > 0) {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(user.name) LIKE :term OR LOWER(user.email) LIKE :term)',
        { term },
      );
    }

    if (query.startDate) {
      qb.andWhere('log.createdAt >= :startDate', {
        startDate: new Date(`${query.startDate}T00:00:00.000Z`),
      });
    }

    if (query.endDate) {
      qb.andWhere('log.createdAt <= :endDate', {
        endDate: new Date(`${query.endDate}T23:59:59.999Z`),
      });
    }

    const [items, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return {
      items: items.map((item) => ({
        id: item.id,
        userId: item.userId,
        userName: item.user?.name || 'Unknown',
        userEmail: item.user?.email || 'Unknown',
        role: item.role,
        conversationId: item.conversationId,
        userRequest: item.userRequest,
        aiResponse: item.aiResponse,
        status: item.status,
        errorMessage: item.errorMessage,
        provider: item.provider,
        model: item.model,
        latencyMs: item.latencyMs,
        createdAt: item.createdAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findOneForAdmin(id: string) {
    const log = await this.logsRepository.findOne({
      where: { id },
      relations: ['user', 'conversation'],
    });
    if (!log) {
      throw new NotFoundException(`Activity log ${id} not found`);
    }
    return {
      id: log.id,
      userId: log.userId,
      userName: log.user?.name || 'Unknown',
      userEmail: log.user?.email || 'Unknown',
      role: log.role,
      conversationId: log.conversationId,
      userRequest: log.userRequest,
      aiResponse: log.aiResponse,
      status: log.status,
      errorMessage: log.errorMessage,
      provider: log.provider,
      model: log.model,
      latencyMs: log.latencyMs,
      createdAt: log.createdAt,
    };
  }

  async findForUser(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await this.logsRepository.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getAdminSummary() {
    const [
      totalUsers,
      totalStudents,
      totalTeachers,
      totalConversations,
      totalInteractions,
    ] = await Promise.all([
      this.usersRepository.count(),
      this.usersRepository.count({ where: { role: Role.STUDENT } }),
      this.usersRepository.count({ where: { role: Role.TEACHER } }),
      this.conversationsRepository.count(),
      this.logsRepository.count(),
    ]);

    return {
      totalUsers,
      totalStudents,
      totalTeachers,
      totalConversations,
      totalInteractions,
    };
  }
}
