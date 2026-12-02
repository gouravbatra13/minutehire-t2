import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiGenerateRequest,
  AiGenerateResult,
  AiProvider,
  AiProviderError,
} from './ai-provider.interface';
import { callOpenAiCompatibleChat } from './groq.provider';

@Injectable()
export class OpenRouterProvider implements AiProvider {
  readonly name = 'openrouter' as const;
  private readonly apiKey: string | null;
  private readonly referer: string;

  constructor(private readonly configService: ConfigService) {
    const key = this.configService.get<string>('OPENROUTER_API_KEY')?.trim();
    this.apiKey = key && key !== 'your-openrouter-api-key' ? key : null;
    this.referer =
      this.configService.get<string>('FRONTEND_URL')?.split(',')[0]?.trim() ||
      'http://localhost:5173';
  }

  isConfigured(): boolean {
    return this.apiKey !== null;
  }

  async generate(request: AiGenerateRequest): Promise<AiGenerateResult> {
    if (!this.apiKey) {
      throw new AiProviderError('OpenRouter API key is not configured', {
        provider: this.name,
        model: request.model,
        retryable: false,
      });
    }

    return callOpenAiCompatibleChat({
      provider: this.name,
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: this.apiKey,
      extraHeaders: {
        'HTTP-Referer': this.referer,
        'X-Title': 'MinuteHire AI',
      },
      request,
    });
  }
}
