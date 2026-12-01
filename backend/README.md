# MinuteHire Task 2 - Backend

NestJS REST API handling authentication, role-based access control, conversation storage in MySQL, activity logging, and Google Gemini AI requests.

## Stack

- NestJS + TypeScript
- TypeORM + MySQL 8 / MariaDB
- Passport JWT + bcrypt (access tokens + rotating refresh tokens)
- `@google/generative-ai`
- Swagger (`/swagger`) and `@nestjs/throttler`

## Setup

```bash
cp .env.example .env
npm install
```

Update `.env` with your local DB settings, JWT secrets, and `GEMINI_API_KEY`.

Run migrations and seed the 3 test accounts:

```bash
npm run migration:run
npm run seed
```

Start the dev server:

```bash
npm run start:dev
```

Useful URLs:
- Health check: `http://localhost:3000/api/v1/health`
- Swagger UI: `http://localhost:3000/swagger`

## Scripts

- `npm test` - unit tests
- `npm run test:e2e` - end-to-end tests (needs a running MySQL instance)
- `npm run build` - compiles TypeScript to `dist/`
- `npm run start:prod` - runs `node dist/main`

## Deploying

1. Create a MySQL 8 database and configure the env vars from `.env.example`.
2. Set `FRONTEND_URL` to your deployed frontend origin so CORS allows requests.
3. Run `npm install && npm run build`.
4. Run `npm run migration:run && npm run seed`.
5. Start the server with `npm run start:prod`.
