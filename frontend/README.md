# MinuteHire Task 2 - Frontend

React + Vite + Tailwind CSS client for the MinuteHire voice learning and teaching platform.

## What's included

- Role-based login and route protection (`ADMIN`, `TEACHER`, `STUDENT`)
- Axios client with automatic token refresh on `401`
- Student and Teacher voice chat workspaces using the browser Web Speech API (`SpeechRecognition` + `speechSynthesis`) with a text input fallback
- Admin dashboard with summary stats, user list, filtered activity logs, and conversation history modal

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Make sure `VITE_API_BASE_URL` in `.env` points to your backend (default is `http://localhost:3000/api/v1`).

For voice input/output, use Chrome or Edge since Firefox/some browsers have limited Web Speech API support.

## Building for production

```bash
npm run build
```

Deploy the generated `dist/` folder to Vercel, Netlify, or any static host. Add a rewrite rule (`/* -> /index.html`, status `200`) so direct visits to `/student`, `/teacher`, or `/admin` don't 404.
