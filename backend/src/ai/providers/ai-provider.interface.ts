import { Role } from '../../roles/role.enum';
import { Message } from '../../conversations/entities/message.entity';

export type AiProviderName = 'gemini' | 'groq' | 'openrouter';

export interface AiGenerateRequest {
  role: Role;
  userMessage: string;
  systemInstruction: string;
  history: Message[];
  model: string;
  timeoutMs: number;
}

export interface AiGenerateResult {
  text: string;
  provider: AiProviderName;
  model: string;
  latencyMs: number;
}

export class AiProviderError extends Error {
  constructor(
    message: string,
    public readonly options: {
      provider: AiProviderName;
      model: string;
      retryable: boolean;
      statusCode?: number;
      isTimeout?: boolean;
    },
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export interface AiProvider {
  readonly name: AiProviderName;
  isConfigured(): boolean;
  generate(request: AiGenerateRequest): Promise<AiGenerateResult>;
}
