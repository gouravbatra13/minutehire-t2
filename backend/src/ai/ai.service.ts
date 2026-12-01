import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Role } from '../roles/role.enum';
import { Message, MessageSender } from '../conversations/entities/message.entity';

const SYSTEM_PROMPTS: Record<Role, string> = {
  [Role.STUDENT]:
    'You are an educational AI assistant helping students understand concepts, solve doubts and improve their learning. Explain answers clearly and encourage learning.',
  [Role.TEACHER]:
    'You are an AI teaching assistant helping teachers prepare lessons, explain subjects, create assessments and plan classroom activities.',
  [Role.ADMIN]:
    'You are a helpful AI assistant for platform administrators.',
};

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly genAI: GoogleGenerativeAI | null;
  private readonly modelName: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    this.modelName =
      this.configService.get<string>('GEMINI_MODEL')?.trim() ||
      'gemini-3.8-flash';

    if (apiKey && apiKey !== 'your-google-gemini-api-key') {
      this.genAI = new GoogleGenerativeAI(apiKey);
    } else {
      this.genAI = null;
      this.logger.warn(
        'GEMINI_API_KEY is not configured. AI requests will fail until a valid key is set.',
      );
    }
  }

  async generateResponse(params: {
    role: Role;
    userMessage: string;
    history?: Message[];
  }): Promise<string> {
    if (!this.genAI) {
      throw new ServiceUnavailableException(
        'AI service is not configured. Please set a valid GEMINI_API_KEY on the server.',
      );
    }

    const systemInstruction = SYSTEM_PROMPTS[params.role] || SYSTEM_PROMPTS[Role.STUDENT];
    const recentHistory = (params.history || []).slice(-10).map((msg) => ({
      role: msg.sender === MessageSender.USER ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));

    const modelsToTry = Array.from(
      new Set([
        this.modelName,
        'gemini-flash-latest',
        'gemini-3.7-flash',
        'gemini-3.5-flash',
      ]),
    );

    let lastError: unknown;
    for (const modelId of modelsToTry) {
      try {
        const model = this.genAI.getGenerativeModel({
          model: modelId,
          systemInstruction,
        });

        const chat = model.startChat({
          history: recentHistory,
        });

        const timeoutMs = 25000;
        const result = await Promise.race([
          chat.sendMessage(params.userMessage),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini API request timed out')), timeoutMs),
          ),
        ]);

        const responseText = result.response.text()?.trim();
        if (!responseText) {
          throw new Error('Gemini returned an empty response');
        }

        return responseText;
      } catch (error) {
        lastError = error;
        const message =
          error instanceof Error ? error.message : 'Unknown AI service error';
        this.logger.warn(`Gemini model ${modelId} failed: ${message}`);

        const isRetryable =
          message.includes('503') ||
          message.includes('404') ||
          message.includes('high demand') ||
          message.includes('overloaded');
        if (!isRetryable) {
          break;
        }
      }
    }

    const message =
      lastError instanceof Error ? lastError.message : 'Unknown AI service error';
    this.logger.error(`Gemini AI error: ${message}`);

    if (message.includes('timed out')) {
      throw new ServiceUnavailableException(
        'AI service timed out. Please try again in a moment.',
      );
    }

    throw new ServiceUnavailableException(
      'AI service is temporarily unavailable. Please try again later.',
    );
  }
}
