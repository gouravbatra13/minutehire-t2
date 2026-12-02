import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { ConversationsModule } from '../conversations/conversations.module';
import { GeminiProvider } from './providers/gemini.provider';
import { GroqProvider } from './providers/groq.provider';
import { OpenRouterProvider } from './providers/openrouter.provider';

@Module({
  imports: [ConfigModule, forwardRef(() => ConversationsModule)],
  controllers: [AiController],
  providers: [AiService, GeminiProvider, GroqProvider, OpenRouterProvider],
  exports: [AiService],
})
export class AiModule {}
