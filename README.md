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
| `npm run test` | Vitest (suite completa) |
| `npm run test:coverage` | Vitest con coverage (umbrales en `vitest.config.ts`) |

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
│   ├── ai/               # Gateway multi-provider (OpenRouter, OpenAI, Anthropic, Gemini, Ollama, vLLM, ComfyUI)
│   ├── publishers/       # Publicación por plataforma (YouTube, Instagram, TikTok, LinkedIn)
│   ├── analytics/        # Sincronización de métricas por plataforma
│   ├── remix-args.ts     # Construcción del plan de remix (filtergraph) — puro, testeable
│   ├── remixer.ts        # Remix síncrono (FFmpeg)
│   ├── remixer-async.ts  # Remix asíncrono con progreso SSE (path de producción del worker)
│   ├── remix-worker.ts   # Ejecuta remix en un worker_thread aislado (opt-in vía USE_WORKER_THREADS)
│   ├── job-queue.ts      # Cola de jobs (DB-backed, handlers download/remix/publish)
│   ├── downloader.ts     # Descarga de videos (yt-dlp subprocess — unificado para todas las plataformas)
│   ├── cleanup.ts        # Limpieza programada de archivos y jobs antiguos
│   ├── db.ts             # Cliente Prisma (SQLite en WAL + busy_timeout para concurrencia)
│   └── schemas.ts        # Validación Zod compartida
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
- **Worker**: `USE_WORKER_THREADS` (`"1"` opt-in para remix en worker_thread aislado, default off), `FFMPEG_TIMEOUT_MS` (timeout del remix async, default 300000ms)

## Endpoints de cron

| Ruta | Descripción |
|------|-------------|
| `GET /api/cron/publish` | Publica content slots programados |
| `GET /api/cron/cleanup` | Borra archivos expirados y jobs antiguos |
| `GET /api/cron/process-jobs` | Procesa jobs stale de la cola (download/remix/publish) |

Protegidos con `Authorization: Bearer <CRON_SECRET>`.

El cliente consulta el estado de jobs asíncronos vía `GET /api/jobs/[id]` (estado y progreso para polling).

## Stack

Next.js 16 · React 19 · Tailwind 4 · Prisma 7 (SQLite) · better-auth · TanStack Query · Radix UI · Zod · Vitest
