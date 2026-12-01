# MinuteHire Task 2

Full-stack NestJS + React app with JWT auth, role-based access (`ADMIN`, `TEACHER`, `STUDENT`), MySQL persistence, Google Gemini AI, and browser voice chat.

## Folder layout

```text
minutehire-task2/
  backend/      NestJS API (TypeORM, MySQL, JWT, Gemini, Swagger)
  frontend/     React + Vite + Tailwind CSS
  ER-DIAGRAM.md Database schema diagram
```

## Getting started locally

You'll need Node.js 20+ and a running MySQL 8 (or MariaDB) server.

### 1. Backend

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and fill in your MySQL credentials, JWT secrets, and `GEMINI_API_KEY`. Then run:

```bash
npm install
npm run migration:run
npm run seed
npm run start:dev
```

The API runs at `http://localhost:3000/api/v1` and Swagger docs are at `http://localhost:3000/swagger`.

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge (recommended for Web Speech API support).

## Seeded test accounts

- Admin: `admin@minutehire.com` / `Admin@123`
- Teacher: `teacher@minutehire.com` / `Teacher@123`
- Student: `student@minutehire.com` / `Student@123`

## Deployment notes

Backend and frontend are set up to deploy separately:

- **Backend**: set `NODE_ENV=production`, MySQL connection vars, strong `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`, `GEMINI_API_KEY`, and `FRONTEND_URL` (comma-separated if multiple). Build with `npm run build`, run `npm run migration:run && npm run seed`, and start with `npm run start:prod`. Health check is at `/api/v1/health`.
- **Frontend**: set `VITE_API_BASE_URL` to your deployed backend URL (ending in `/api/v1`), build with `npm run build`, and serve `dist/` with an SPA fallback to `index.html`.
