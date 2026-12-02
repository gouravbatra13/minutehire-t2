import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '../roles/role.enum';
import { Message } from '../conversations/entities/message.entity';
import {
  AiGenerateResult,
  AiProvider,
  AiProviderError,
  AiProviderName,
} from './providers/ai-provider.interface';
import { GeminiProvider } from './providers/gemini.provider';
import { GroqProvider } from './providers/groq.provider';
import { OpenRouterProvider } from './providers/openrouter.provider';

const SYSTEM_PROMPTS: Record<Role, string> = {
  [Role.STUDENT]:
    'You are an educational AI assistant helping students understand concepts, solve doubts and improve their learning. Explain answers clearly and encourage learning.',
  [Role.TEACHER]:
    'You are an AI teaching assistant helping teachers prepare lessons, explain subjects, create assessments and plan classroom activities.',
  [Role.ADMIN]:
    'You are a helpful AI assistant for platform administrators.',
};

interface FallbackCandidate {
  provider: AiProvider;
  model: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly primaryProvider: AiProviderName;
  private readonly fallbackEnabled: boolean;
  private readonly requestTimeoutMs: number;
  private readonly geminiModel: string;
  private readonly geminiFallbackModel: string;
  private readonly groqModel: string;
  private readonly openRouterModel: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly geminiProvider: GeminiProvider,
    private readonly groqProvider: GroqProvider,
    private readonly openRouterProvider: OpenRouterProvider,
  ) {
    const rawPrimary = (
      this.configService.get<string>('AI_PRIMARY_PROVIDER') || 'gemini'
    )
      .trim()
      .toLowerCase();
    this.primaryProvider =
      rawPrimary === 'groq' || rawPrimary === 'openrouter'
        ? rawPrimary
        : 'gemini';

    const fallbackFlag = this.configService.get<string>('AI_FALLBACK_ENABLED');
    this.fallbackEnabled = fallbackFlag === undefined ? true : fallbackFlag !== 'false';

    const timeoutRaw = parseInt(
      this.configService.get<string>('AI_REQUEST_TIMEOUT_MS') || '30000',
      10,
    );
    this.requestTimeoutMs =
      Number.isFinite(timeoutRaw) && timeoutRaw >= 500 ? timeoutRaw : 30000;

    this.geminiModel =
      this.configService.get<string>('GEMINI_MODEL')?.trim() ||
      'gemini-flash-lite-latest';
    this.geminiFallbackModel =
      this.configService.get<string>('GEMINI_FALLBACK_MODEL')?.trim() ||
      'gemini-3.1-flash-lite';
    this.groqModel =
      this.configService.get<string>('GROQ_MODEL')?.trim() ||
      'llama-3.3-70b-versatile';
    this.openRouterModel =
      this.configService.get<string>('OPENROUTER_MODEL')?.trim() ||
      'meta-llama/llama-3.3-70b-instruct:free';

    const configuredProviders = [
      this.geminiProvider.isConfigured() ? 'gemini' : null,
      this.groqProvider.isConfigured() ? 'groq' : null,
      this.openRouterProvider.isConfigured() ? 'openrouter' : null,
    ].filter(Boolean);

    this.logger.log(
      `AI orchestration ready (primary=${this.primaryProvider}, fallbackEnabled=${this.fallbackEnabled}, timeoutMs=${this.requestTimeoutMs}, configured=[${configuredProviders.join(', ')}])`,
    );
  }

  private buildCandidateChain(): FallbackCandidate[] {
    const geminiCandidates: FallbackCandidate[] = [];
    if (this.geminiProvider.isConfigured()) {
      geminiCandidates.push({
        provider: this.geminiProvider,
        model: this.geminiModel,
      });
      if (
        this.fallbackEnabled &&
        this.geminiFallbackModel &&
        this.geminiFallbackModel !== this.geminiModel
      ) {
        geminiCandidates.push({
          provider: this.geminiProvider,
          model: this.geminiFallbackModel,
        });
      }
    }

    const groqCandidate: FallbackCandidate[] = this.groqProvider.isConfigured()
      ? [{ provider: this.groqProvider, model: this.groqModel }]
      : [];

    const openRouterCandidate: FallbackCandidate[] =
      this.openRouterProvider.isConfigured()
        ? [{ provider: this.openRouterProvider, model: this.openRouterModel }]
        : [];

    if (!this.fallbackEnabled) {
      if (this.primaryProvider === 'groq') return groqCandidate;
      if (this.primaryProvider === 'openrouter') return openRouterCandidate;
      return geminiCandidates.slice(0, 1);
    }

    if (this.primaryProvider === 'groq') {
      return [...groqCandidate, ...geminiCandidates, ...openRouterCandidate];
    }
    if (this.primaryProvider === 'openrouter') {
      return [...openRouterCandidate, ...geminiCandidates, ...groqCandidate];
    }
    return [...geminiCandidates, ...groqCandidate, ...openRouterCandidate];
  }

  private async sleepWithJitter(attempt: number): Promise<void> {
    const baseMs = 250 * Math.pow(2, attempt);
    const jitterMs = Math.floor(Math.random() * 150);
    await new Promise((resolve) => setTimeout(resolve, baseMs + jitterMs));
  }

  async generateResponse(params: {
    role: Role;
    userMessage: string;
    history?: Message[];
  }): Promise<AiGenerateResult> {
    const candidates = this.buildCandidateChain();
    if (candidates.length === 0) {
      throw new ServiceUnavailableException(
        'No AI provider is configured. Please set GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY.',
      );
    }

    const systemInstruction =
      SYSTEM_PROMPTS[params.role] || SYSTEM_PROMPTS[Role.STUDENT];
    const history = params.history || [];

    let lastError: AiProviderError | null = null;

    for (const candidate of candidates) {
      // Allow 1 quick retry with exponential backoff + jitter for non-timeout transient errors (429/5xx)
      const maxAttempts = 2;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const result = await candidate.provider.generate({
            role: params.role,
            userMessage: params.userMessage,
            systemInstruction,
            history,
            model: candidate.model,
            timeoutMs: this.requestTimeoutMs,
          });

          this.logger.log(
            `AI response succeeded (role=${params.role}, provider=${result.provider}, model=${result.model}, latencyMs=${result.latencyMs})`,
          );

          return result;
        } catch (err) {
          const providerErr =
            err instanceof AiProviderError
              ? err
              : new AiProviderError(
                  err instanceof Error ? err.message : 'Unknown AI error',
                  {
                    provider: candidate.provider.name,
                    model: candidate.model,
                    retryable: true,
                  },
                );

          lastError = providerErr;

          this.logger.warn(
            `AI attempt failed (role=${params.role}, provider=${providerErr.options.provider}, model=${providerErr.options.model}, attempt=${attempt + 1}/${maxAttempts}, status=${providerErr.options.statusCode || 'n/a'}): ${providerErr.message}`,
          );

          // Do not retry permanent 4xx errors or timeouts on the same candidate; move to next fallback
          if (!providerErr.options.retryable || providerErr.options.isTimeout) {
            break;
          }

          if (attempt + 1 < maxAttempts) {
            await this.sleepWithJitter(attempt);
          }
        }
      }
    }

    this.logger.error(
      `All configured AI providers failed (lastProvider=${lastError?.options.provider}, lastModel=${lastError?.options.model}): ${lastError?.message}`,
    );

    if (lastError?.options.isTimeout) {
      throw new ServiceUnavailableException(
        'AI service timed out across available providers. Please try again in a moment.',
      );
    }

    throw new ServiceUnavailableException(
      'AI service is temporarily unavailable. Please try again later.',
    );
  }
}
