import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { AiProviderError } from './providers/ai-provider.interface';
import { Role } from '../roles/role.enum';

function createConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  const defaults: Record<string, string> = {
    AI_PRIMARY_PROVIDER: 'gemini',
    AI_FALLBACK_ENABLED: 'true',
    AI_REQUEST_TIMEOUT_MS: '5000',
    GEMINI_MODEL: 'gemini-flash-lite-latest',
    GEMINI_FALLBACK_MODEL: 'gemini-3.1-flash-lite',
    GROQ_MODEL: 'llama-3.3-70b-versatile',
    OPENROUTER_MODEL: 'meta-llama/llama-3.3-70b-instruct:free',
  };
  const map = { ...defaults, ...overrides };
  return {
    get: jest.fn((key: string) => map[key]),
  } as unknown as ConfigService;
}

describe('AiService (Multi-Provider Fallback)', () => {
  it('throws ServiceUnavailableException when no provider is configured', async () => {
    const gemini = { name: 'gemini' as const, isConfigured: () => false, generate: jest.fn() };
    const groq = { name: 'groq' as const, isConfigured: () => false, generate: jest.fn() };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);

    await expect(
      service.generateResponse({ role: Role.STUDENT, userMessage: 'Hello', history: [] }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('returns primary Gemini response when primary succeeds', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest.fn().mockResolvedValue({
        text: 'Primary Gemini answer',
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
        latencyMs: 120,
      }),
    };
    const groq = { name: 'groq' as const, isConfigured: () => true, generate: jest.fn() };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);
    const res = await service.generateResponse({ role: Role.STUDENT, userMessage: 'Hi', history: [] });

    expect(res.provider).toBe('gemini');
    expect(res.model).toBe('gemini-flash-lite-latest');
    expect(res.text).toBe('Primary Gemini answer');
    expect(groq.generate).not.toHaveBeenCalled();
  });

  it('falls back to secondary Gemini model when primary Gemini times out', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest
        .fn()
        .mockRejectedValueOnce(
          new AiProviderError('Gemini API request timed out', {
            provider: 'gemini',
            model: 'gemini-flash-lite-latest',
            retryable: true,
            isTimeout: true,
            statusCode: 504,
          }),
        )
        .mockResolvedValueOnce({
          text: 'Secondary Gemini answer',
          provider: 'gemini',
          model: 'gemini-3.1-flash-lite',
          latencyMs: 310,
        }),
    };
    const groq = { name: 'groq' as const, isConfigured: () => false, generate: jest.fn() };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);
    const res = await service.generateResponse({ role: Role.TEACHER, userMessage: 'Plan', history: [] });

    expect(res.provider).toBe('gemini');
    expect(res.model).toBe('gemini-3.1-flash-lite');
    expect(gemini.generate).toHaveBeenCalledTimes(2);
  });

  it('falls back to Groq when both Gemini models fail', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest.fn().mockRejectedValue(
        new AiProviderError('Gemini API request timed out', {
          provider: 'gemini',
          model: 'gemini-flash-lite-latest',
          retryable: true,
          isTimeout: true,
          statusCode: 504,
        }),
      ),
    };
    const groq = {
      name: 'groq' as const,
      isConfigured: () => true,
      generate: jest.fn().mockResolvedValue({
        text: 'Groq fallback answer',
        provider: 'groq',
        model: 'llama-3.3-70b-versatile',
        latencyMs: 250,
      }),
    };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);
    const res = await service.generateResponse({ role: Role.STUDENT, userMessage: 'Help', history: [] });

    expect(res.provider).toBe('groq');
    expect(res.model).toBe('llama-3.3-70b-versatile');
    expect(res.text).toBe('Groq fallback answer');
  });

  it('falls back to OpenRouter when Gemini and Groq fail', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest.fn().mockRejectedValue(
        new AiProviderError('Gemini 503', {
          provider: 'gemini',
          model: 'gemini-flash-lite-latest',
          retryable: true,
          isTimeout: true,
          statusCode: 503,
        }),
      ),
    };
    const groq = {
      name: 'groq' as const,
      isConfigured: () => true,
      generate: jest.fn().mockRejectedValue(
        new AiProviderError('Groq 502', {
          provider: 'groq',
          model: 'llama-3.3-70b-versatile',
          retryable: true,
          isTimeout: true,
          statusCode: 502,
        }),
      ),
    };
    const openrouter = {
      name: 'openrouter' as const,
      isConfigured: () => true,
      generate: jest.fn().mockResolvedValue({
        text: 'OpenRouter fallback answer',
        provider: 'openrouter',
        model: 'meta-llama/llama-3.3-70b-instruct:free',
        latencyMs: 410,
      }),
    };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);
    const res = await service.generateResponse({ role: Role.STUDENT, userMessage: 'Help', history: [] });

    expect(res.provider).toBe('openrouter');
    expect(res.text).toBe('OpenRouter fallback answer');
  });

  it('does not retry permanent 401 invalid API key errors indefinitely', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest.fn().mockRejectedValue(
        new AiProviderError('Gemini authentication or request error (401)', {
          provider: 'gemini',
          model: 'gemini-flash-lite-latest',
          retryable: false,
          statusCode: 401,
        }),
      ),
    };
    const groq = { name: 'groq' as const, isConfigured: () => false, generate: jest.fn() };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);

    await expect(
      service.generateResponse({ role: Role.STUDENT, userMessage: 'Hi', history: [] }),
    ).rejects.toThrow(ServiceUnavailableException);

    // 2 candidates (primary + fallback model), each attempted only once (not retried)
    expect(gemini.generate).toHaveBeenCalledTimes(2);
  });

  it('retries once with backoff on 429 rate limit before falling back', async () => {
    const gemini = {
      name: 'gemini' as const,
      isConfigured: () => true,
      generate: jest
        .fn()
        .mockRejectedValueOnce(
          new AiProviderError('Gemini transient failure: 429', {
            provider: 'gemini',
            model: 'gemini-flash-lite-latest',
            retryable: true,
            statusCode: 429,
          }),
        )
        .mockResolvedValueOnce({
          text: 'Recovered after 429 retry',
          provider: 'gemini',
          model: 'gemini-flash-lite-latest',
          latencyMs: 180,
        }),
    };
    const groq = { name: 'groq' as const, isConfigured: () => false, generate: jest.fn() };
    const openrouter = { name: 'openrouter' as const, isConfigured: () => false, generate: jest.fn() };

    const service = new AiService(createConfig(), gemini as any, groq as any, openrouter as any);
    const res = await service.generateResponse({ role: Role.STUDENT, userMessage: 'Hi', history: [] });

    expect(res.text).toBe('Recovered after 429 retry');
    expect(gemini.generate).toHaveBeenCalledTimes(2);
  });
});
