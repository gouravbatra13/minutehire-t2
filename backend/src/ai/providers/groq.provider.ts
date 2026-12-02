import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiGenerateRequest,
  AiGenerateResult,
  AiProvider,
  AiProviderError,
  AiProviderName,
} from './ai-provider.interface';
import { MessageSender } from '../../conversations/entities/message.entity';

export async function callOpenAiCompatibleChat(params: {
  provider: AiProviderName;
  endpoint: string;
  apiKey: string;
  extraHeaders?: Record<string, string>;
  request: AiGenerateRequest;
}): Promise<AiGenerateResult> {
  const { provider, endpoint, apiKey, extraHeaders, request } = params;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), request.timeoutMs);

  const messages = [
    { role: 'system', content: request.systemInstruction },
    ...request.history.slice(-10).map((msg) => ({
      role: msg.sender === MessageSender.USER ? 'user' : 'assistant',
      content: msg.content,
    })),
    { role: 'user', content: request.userMessage },
  ];

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(extraHeaders || {}),
      },
      body: JSON.stringify({
        model: request.model,
        messages,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const isPermanent = status === 400 || status === 401 || status === 403;
      const isRetryable =
        !isPermanent && (status === 429 || (status >= 500 && status <= 599));

      throw new AiProviderError(
        `${provider} returned HTTP ${status}`,
        {
          provider,
          model: request.model,
          retryable: isRetryable,
          statusCode: status,
        },
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();

    if (!text) {
      throw new AiProviderError(`${provider} returned an empty response`, {
        provider,
        model: request.model,
        retryable: true,
      });
    }

    return {
      text,
      provider,
      model: request.model,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    if (error instanceof AiProviderError) {
      throw error;
    }

    const rawMessage =
      error instanceof Error ? error.message : 'Unknown provider error';
    const isTimeout =
      (error instanceof Error && error.name === 'AbortError') ||
      rawMessage.includes('aborted') ||
      rawMessage.includes('timed out');

    throw new AiProviderError(
      isTimeout
        ? `${provider} request timed out`
        : `${provider} network failure: ${rawMessage.slice(0, 120)}`,
      {
        provider,
        model: request.model,
        retryable: true,
        isTimeout,
        statusCode: isTimeout ? 504 : undefined,
      },
    );
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class GroqProvider implements AiProvider {
  readonly name = 'groq' as const;
  private readonly apiKey: string | null;

  constructor(private readonly configService: ConfigService) {
    const key = this.configService.get<string>('GROQ_API_KEY')?.trim();
    this.apiKey = key && key !== 'your-groq-api-key' ? key : null;
  }

  isConfigured(): boolean {
    return this.apiKey !== null;
  }

  async generate(request: AiGenerateRequest): Promise<AiGenerateResult> {
    if (!this.apiKey) {
      throw new AiProviderError('Groq API key is not configured', {
        provider: this.name,
        model: request.model,
        retryable: false,
      });
    }

    return callOpenAiCompatibleChat({
      provider: this.name,
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: this.apiKey,
      request,
    });
  }
}
