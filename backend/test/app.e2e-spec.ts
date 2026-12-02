import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, ServiceUnavailableException } from '@nestjs/common';
import request from 'supertest';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../src/app.module';
import { AiService } from '../src/ai/ai.service';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('MinuteHire Task 2 (E2E)', () => {
  let app: INestApplication;
  let aiServiceMock: { generateResponse: jest.Mock };

  let adminToken: string;
  let teacherToken: string;
  let teacherRefreshToken: string;
  let studentToken: string;
  let studentConversationId: string;
  let teacherConversationId: string;

  beforeAll(async () => {
    aiServiceMock = {
      generateResponse: jest.fn(async ({ role, userMessage }) => ({
        text: `[Mocked Gemini ${role} Reply] Answer to: ${userMessage}`,
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
        latencyMs: 42,
      })),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AiService)
      .useValue(aiServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalHttpExceptionFilter());

    const swaggerConfig = new DocumentBuilder()
      .setTitle('MinuteHire Task 2 API')
      .setVersion('1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth')
      .build();
    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('swagger', app, doc);

    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /api/v1/health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /swagger-json exposes OpenAPI spec', async () => {
    const res = await request(app.getHttpServer()).get('/swagger-json').expect(200);
    expect(res.body.openapi).toBeDefined();
    expect(res.body.paths['/api/v1/auth/login']).toBeDefined();
  });

  it('Rejects invalid credentials with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'student@minutehire.com', password: 'WrongPassword!' })
      .expect(401);
  });

  it('Logs in Admin, Teacher, and Student with seeded credentials', async () => {
    const adminRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@minutehire.com', password: 'Admin@123' })
      .expect(200);
    expect(adminRes.body.user.role).toBe('ADMIN');
    expect(adminRes.body.accessToken).toBeDefined();
    adminToken = adminRes.body.accessToken;

    const teacherRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'teacher@minutehire.com', password: 'Teacher@123' })
      .expect(200);
    expect(teacherRes.body.user.role).toBe('TEACHER');
    teacherToken = teacherRes.body.accessToken;
    teacherRefreshToken = teacherRes.body.refreshToken;

    const studentRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'student@minutehire.com', password: 'Student@123' })
      .expect(200);
    expect(studentRes.body.user.role).toBe('STUDENT');
    studentToken = studentRes.body.accessToken;
  });

  it('Blocks Student and Teacher from Admin endpoints (403)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/activity-logs')
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);
  });

  it('Student completes an AI conversation and messages are saved in MySQL', async () => {
    const convRes = await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ title: 'Physics Help' })
      .expect(201);
    studentConversationId = convRes.body.id;

    const msgRes = await request(app.getHttpServer())
      .post(`/api/v1/conversations/${studentConversationId}/messages`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ content: 'Explain Newton first law' })
      .expect(201);

    expect(msgRes.body.userMessage.content).toBe('Explain Newton first law');
    expect(msgRes.body.aiMessage.content).toContain('Mocked Gemini STUDENT Reply');
  });

  it('Teacher completes an AI conversation via /ai/chat', async () => {
    const chatRes = await request(app.getHttpServer())
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ message: 'Create a 5-question algebra quiz' })
      .expect(201);

    teacherConversationId = chatRes.body.conversationId;
    expect(chatRes.body.aiMessage.content).toContain('Mocked Gemini TEACHER Reply');
  });

  it('Enforces conversation ownership: Student cannot read Teacher conversation and vice versa', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${teacherConversationId}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${studentConversationId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .expect(403);
  });

  it('Admin can view all users, conversations, summary, and activity logs', async () => {
    const usersRes = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(usersRes.body.length).toBeGreaterThanOrEqual(3);

    const summaryRes = await request(app.getHttpServer())
      .get('/api/v1/activity-logs/summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(summaryRes.body.totalInteractions).toBeGreaterThanOrEqual(2);

    const logsRes = await request(app.getHttpServer())
      .get('/api/v1/activity-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(logsRes.body.items.length).toBeGreaterThanOrEqual(2);

    const convRes = await request(app.getHttpServer())
      .get(`/api/v1/conversations/${studentConversationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(convRes.body.messages.length).toBe(2);
  });

  it('Handles AI service failure gracefully (503) and logs FAILED status', async () => {
    aiServiceMock.generateResponse.mockRejectedValueOnce(
      new ServiceUnavailableException('AI service is temporarily unavailable.'),
    );

    await request(app.getHttpServer())
      .post(`/api/v1/conversations/${studentConversationId}/messages`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ content: 'Trigger failure' })
      .expect(503);

    const logsRes = await request(app.getHttpServer())
      .get('/api/v1/activity-logs')
      .query({ role: 'STUDENT' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const failedLog = logsRes.body.items.find((l: any) => l.status === 'FAILED');
    expect(failedLog).toBeDefined();
  });

  it('Rotates refresh token, rejects reused/revoked tokens, and supports logout', async () => {
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: teacherRefreshToken })
      .expect(200);

    expect(refreshRes.body.accessToken).toBeDefined();
    expect(refreshRes.body.refreshToken).toBeDefined();
    expect(refreshRes.body.refreshToken).not.toBe(teacherRefreshToken);

    // Reusing the old (rotated) refresh token must be rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: teacherRefreshToken })
      .expect(401);

    // Logout with the new refresh token revokes it
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.accessToken}`)
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(200);

    // Logged-out refresh token must be rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(401);
  });

  it('Allows authenticated profile, /users/me, /activity-logs/me, and rejects unauthenticated or empty requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/profile').expect(401);

    const profileRes = await request(app.getHttpServer())
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(profileRes.body.email).toBe('student@minutehire.com');

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(meRes.body.role).toBe('STUDENT');

    const myLogsRes = await request(app.getHttpServer())
      .get('/api/v1/activity-logs/me')
      .query({ page: 1, limit: 10 })
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(Array.isArray(myLogsRes.body.items)).toBe(true);

    // Whitespace-only message must be rejected with 400
    await request(app.getHttpServer())
      .post(`/api/v1/conversations/${studentConversationId}/messages`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ content: '    ' })
      .expect(400);
  });
});
