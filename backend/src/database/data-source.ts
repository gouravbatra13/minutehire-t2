import 'dotenv/config';
import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { Conversation } from '../conversations/entities/conversation.entity';
import { Message } from '../conversations/entities/message.entity';
import { ActivityLog } from '../activity-logs/entities/activity-log.entity';
import { InitialSchema1700000000000 } from './migrations/1700000000000-InitialSchema';
import { AddAiProviderMetadata1700000001000 } from './migrations/1700000001000-AddAiProviderMetadata';

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DATABASE_HOST || '127.0.0.1',
  port: parseInt(process.env.DATABASE_PORT || '3306', 10),
  username: process.env.DATABASE_USERNAME || 'root',
  password: process.env.DATABASE_PASSWORD || '',
  database: process.env.DATABASE_NAME || 'minutehire_task2',
  entities: [User, RefreshToken, Conversation, Message, ActivityLog],
  migrations: [InitialSchema1700000000000, AddAiProviderMetadata1700000001000],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});
