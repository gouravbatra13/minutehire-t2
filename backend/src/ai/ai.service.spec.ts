import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { Role } from '../roles/role.enum';

describe('AiService', () => {
  it('throws ServiceUnavailableException when GEMINI_API_KEY is not configured', async () => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'GEMINI_API_KEY') return 'your-google-gemini-api-key';
        if (key === 'GEMINI_MODEL') return 'gemini-3.8-flash';
        return undefined;
      }),
    } as unknown as ConfigService;

    const aiService = new AiService(configService);

    await expect(
      aiService.generateResponse({
        role: Role.STUDENT,
        userMessage: 'Hello',
        history: [],
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
