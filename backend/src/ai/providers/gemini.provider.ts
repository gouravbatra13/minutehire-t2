import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  AiGenerateRequest,
  AiGenerateResult,
  AiProvider,
  AiProviderError,
} from './ai-provider.interface';
import { MessageSender } from '../../conversations/entities/message.entity';

@Injectable()
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini' as const;
  private readonly genAI: GoogleGenerativeAI | null;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    if (apiKey && apiKey !== 'your-google-gemini-api-key') {
      this.genAI = new GoogleGenerativeAI(apiKey);
    } else {
      this.genAI = null;
    }
  }

  isConfigured(): boolean {
    return this.genAI !== null;
  }

  async generate(request: AiGenerateRequest): Promise<AiGenerateResult> {
    if (!this.genAI) {
      throw new AiProviderError('Gemini API key is not configured', {
        provider: this.name,
        model: request.model,
        retryable: false,
      });
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);

    const recentHistory = request.history.slice(-10).map((msg) => ({
      role: msg.sender === MessageSender.USER ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));

    try {
      const model = this.genAI.getGenerativeModel({
        model: request.model,
        systemInstruction: request.systemInstruction,
      });

      const chat = model.startChat({ history: recentHistory });
      const result = await Promise.race([
        chat.sendMessage(request.userMessage, { signal: controller.signal }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('Gemini API request timed out')),
            request.timeoutMs,
          ),
        ),
      ]);

      const text = result.response.text()?.trim();
      if (!text) {
        throw new AiProviderError('Gemini returned an empty response', {
          provider: this.name,
          model: request.model,
          retryable: true,
        });
      }

      return {
        text,
        provider: this.name,
        model: request.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (error instanceof AiProviderError) {
        throw error;
      }

      const rawMessage =
        error instanceof Error ? error.message : 'Unknown Gemini error';
      const isTimeout =
        (error instanceof Error && error.name === 'AbortError') ||
        rawMessage.includes('aborted') ||
        rawMessage.includes('timed out');

      if (isTimeout) {
        throw new AiProviderError('Gemini API request timed out', {
          provider: this.name,
          model: request.model,
          retryable: true,
          isTimeout: true,
          statusCode: 504,
        });
      }

      const statusMatch = /\[(\d{3})\s/.exec(rawMessage);
      const statusCode = statusMatch ? parseInt(statusMatch[1], 10) : undefined;

      const isPermanentAuthOrBadRequest =
        statusCode === 400 ||
        statusCode === 401 ||
        statusCode === 403 ||
        rawMessage.includes('API_KEY_INVALID') ||
        rawMessage.includes('API key not valid');

      const isRetryable =
        !isPermanentAuthOrBadRequest &&
        (statusCode === 429 ||
          statusCode === 404 ||
          (statusCode !== undefined && statusCode >= 500) ||
          rawMessage.includes('high demand') ||
          rawMessage.includes('overloaded') ||
          rawMessage.includes('fetch failed') ||
          rawMessage.includes('ECONNRESET') ||
          rawMessage.includes('ETIMEDOUT'));

      throw new AiProviderError(
        isPermanentAuthOrBadRequest
          ? `Gemini authentication or request error (${statusCode || '4xx'})`
          : `Gemini transient failure: ${rawMessage.slice(0, 160)}`,
        {
          provider: this.name,
          model: request.model,
          retryable: isRetryable,
          statusCode,
        },
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
