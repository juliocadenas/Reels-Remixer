# Reels-Remixer

Plataforma de agencia de contenido para redes sociales. Descarga videos de YouTube/TikTok/Instagram, remixalos con FFmpeg (watermark, reacción PIP, subtítulos, música, aspect ratio), genera copy con IA, y publica en múltiples plataformas.

## Requisitos

- Node.js 20+
- FFmpeg en PATH
- yt-dlp en PATH

## Setup

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev
```

## Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run test` | Vitest |

## Arquitectura

```
src/
├── app/
│   ├── api/          # Rutas API (download, remix, publish, ai, cron, media...)
│   ├── studio/       # Editor de video (remix UI)
│   ├── history/      # Historial de remixes
│   └── login/        # Autenticación
├── components/       # UI (studio panels, planner, strategy)
├── lib/
│   ├── ai/           # Gateway multi-provider (OpenRouter, OpenAI, Anthropic, Gemini, Ollama, vLLM, ComfyUI)
│   ├── publishers/   # Publicación por plataforma (YouTube, Instagram, TikTok, LinkedIn)
│   ├── remixer.ts    # Remix síncrono (FFmpeg)
│   ├── remixer-async.ts  # Remix asíncrono con progreso
│   ├── job-queue.ts  # Cola de jobs (DB-backed)
│   ├── downloader.ts # Descarga de videos (yt-dlp / ytdl-core)
│   ├── cleanup.ts    # Limpieza programada de archivos
│   └── schemas.ts    # Validación Zod compartida
└── middleware.ts     # Rate limiting por IP
```

## Variables de entorno

Ver `.env.example` para la lista completa. Categorías:

- **DB**: `DATABASE_URL` (SQLite)
- **Auth**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- **AI**: `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OLLAMA_BASE_URL`, `VLLM_BASE_URL`, `COMFYUI_BASE_URL`
- **OAuth plataformas**: `INSTAGRAM_*`, `TIKTOK_*`, `YOUTUBE_*`, `LINKEDIN_*`
- **Storage**: `FILE_TTL_DAYS` (días antes de borrar archivos, default 7)
- **Cron**: `CRON_SECRET`

## Endpoints de cron

| Ruta | Descripción |
|------|-------------|
| `GET /api/cron/publish` | Publica content slots programados |
| `GET /api/cron/cleanup` | Borra archivos expirados y jobs antiguos |

Protegidos con `Authorization: Bearer <CRON_SECRET>`.

## Stack

Next.js 16 · React 19 · Tailwind 4 · Prisma 7 (SQLite) · better-auth · TanStack Query · Radix UI · Zod · Vitest
