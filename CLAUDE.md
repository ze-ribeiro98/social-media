# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## What This Is

**Social Media AI** — a tool that helps create viral Instagram Reels by analyzing competitor content. It scrapes competitors' recent videos, identifies the most viral ones, analyzes them with AI (video understanding + content breakdown), and generates new adapted video concepts for a given brand.

---

## How to Run

```bash
cd app
npm install
npm run dev
# Open http://localhost:3000
```

**System prerequisites** (for yt-dlp discovery / import):
- **yt-dlp standalone binary** at `app/bin/yt-dlp` — self-contained (own Python), so it does NOT depend on system Python. Download once:
  `curl -L -o app/bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos && chmod +x app/bin/yt-dlp`
  (Linux: use `yt-dlp_linux`.) Override path with `YTDLP_BINARY`. If absent, falls back to the `youtube-dl-exec` bundled binary, which **requires Python 3.10+** (the macOS system Python 3.9 is too old).
- **ffmpeg** — optional; only needed if merging formats. Profile listing and analysis fetch the direct URL directly.
- **Instagram via yt-dlp requires logged-in cookies** (profile listing is marked "broken" without them; TikTok works without login). Provide cookies via either:
  - The UI: **Configurações → Criadores → Login do Instagram (cookies)** → paste a Netscape `cookies.txt`, saved to `data/cookies.txt`
  - `.env`: `YTDLP_COOKIES_FROM_BROWSER=chrome` (or `firefox`/`safari`) or `YTDLP_COOKIES_FILE=/abs/path/cookies.txt`
- **Scrapling** (optional, recommended) — replaces the fragile HTML fallback for Instagram URL resolution. When cookies expire, Scrapling uses TLS fingerprint spoofing + Playwright headless browser to resolve reel URLs without authentication:
  ```bash
  pip install scrapling
  scrapling install   # installs Playwright + Chromium (for DynamicFetcher)
  ```
  Without Scrapling, the app falls back to the raw HTML scrape which fails on modern Instagram pages. Override Python binary with `PYTHON_BIN` env var.

**Required environment variables** (in `.env` at project root):
- `GEMINI_API_KEY` — Google Gemini video analysis
- `ANTHROPIC_API_KEY` — Claude concept generation
- `APIFY_API_TOKEN` — optional; only if using Apify discovery on Run page

---

## Tech Stack

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS** + **shadcn/ui** components
- **CSV files** for data storage (in `data/` directory)
- **Instagram web API + cookies.txt** — Profile/category discovery for Instagram Reels (`web_profile_info` + `clips/user`)
- **yt-dlp** (`youtube-dl-exec`) — TikTok profile discovery and Instagram/TikTok single URL/direct video resolve during analysis
- **Apify** — Optional fallback Instagram scraper (Run → Advanced → Discovery method)
- **Google Gemini 2.0 Flash** — Video analysis (free-text markdown + optional structured JSON `visualAnalysis`)
- **Claude Sonnet** — New concept generation + production briefs (script + filming guide)

---

## How The System Works

The pipeline is split into two independent steps: **Collect** (no AI) and **Analyze** (AI).

**Step 1 — Collect (page: Recolher Vídeos, no AI, no Config):**
1. **By Category** — pick a creator category. Instagram uses the logged-in web API + `data/cookies.txt` to list reels; TikTok uses yt-dlp flat playlist. Both are fast and do NOT resolve each video's direct URL during collection. Filter by date, take top-K by views.
2. **By URL** — paste Instagram/TikTok reel URLs; resolved via yt-dlp.
3. Saved to `data/videos.csv` with empty `analysis`/`configName` and a `category`. These are "Por analisar" (pending). Duplicates (same link) are skipped.
   - API: `POST /api/pipeline/collect` (SSE) → `runCollectPipeline`

**Step 2 — Analyze (page: Vídeos, on demand):**
1. Select pending videos (or "Analisar todos os pendentes"), choose a **Config**.
2. For each video: re-resolve the direct video URL from its link via yt-dlp → download → Gemini free-text analysis → optional structured visual JSON (`visualAnalysis`) → Claude concepts with Brand context.
3. The video row is updated in place with `analysis`, `newConcepts`, `visualAnalysis`, `configName`.
   - API: `POST /api/pipeline/analyze` (SSE) → `runAnalyzePipeline`

A video is considered "analyzed" once `analysis` is non-empty (`isAnalyzed()` in `types.ts`).

> Legacy combined pipeline (`runPipeline`, `runManualPipeline` + `/api/pipeline`, `/api/pipeline/manual`) still exists but is no longer wired into the UI.

### Config options

- **Analysis Instruction** — How Gemini should break down the video (markdown)
- **New Concepts Instruction** — How Claude should adapt the reference for the brand
- **Structured visual analysis** — Extra Gemini JSON schema pass → `visualAnalysis` column

---

## Workspace Structure

```
.
├── CLAUDE.md                              # This file
├── .env                                   # API keys (not committed)
├── app/                                   # Next.js application
│   ├── src/
│   │   ├── app/                           # Pages and API routes
│   │   │   ├── page.tsx                   # Dashboard
│   │   │   ├── videos/page.tsx            # Videos browser with thumbnails
│   │   │   ├── producao/page.tsx          # Production briefs (script + Secção A Guia Filmagem) + Vídeos de Inspiração
│   │   │   └── api/                       # API routes (configs, creators, videos, pipeline,
│   │   │                                  #   production, synthesis, inspiration)
│   │   ├── lib/                           # Core logic
│   │   │   ├── pipeline.ts               # Pipeline orchestration
│   │   │   ├── ytdlp.ts                  # yt-dlp profile scrape + URL resolve
│   │   │   ├── instagram-resolve.ts      # Post URL resolve (yt-dlp + HTML fallback)
│   │   │   ├── apify.ts                  # Apify scraper client (optional)
│   │   │   ├── gemini.ts                 # Gemini text + structured JSON + inspiration analysis
│   │   │   ├── claude.ts                 # Claude concepts + production brief (script + filming guide + synthesis)
│   │   │   ├── briefs.ts                 # BriefDocument store (data/briefs/<id>.json + CSV fallback)
│   │   │   ├── inspiration.ts            # Inspiration videos JSON store (weight 2x)
│   │   │   ├── production-template.ts    # Production template defaults + HyperFrames migration
│   │   │   ├── csv.ts                    # CSV read/write utilities
│   │   │   └── types.ts                  # TypeScript interfaces
│   │   └── components/                    # UI components (shadcn + custom)
│   └── package.json
├── data/                                  # CSV data storage + JSON stores
│   ├── configs.csv                        # Pipeline configurations
│   ├── creators.csv                       # Instagram creator accounts
│   ├── categories.csv                     # Categories + synthesisPrompt per niche
│   ├── videos.csv                         # Collected + analyzed videos
│   ├── synthesis.csv                      # Generated syntheses
│   ├── production-briefs.csv              # Briefs index (CSV)
│   ├── briefs/                            # BriefDocument JSON per brief (schemaVersion 2)
│   ├── strategy/                          # framework.md + scripts (v1–v8 markdown)
│   ├── production-template.json           # Role + instruções das secções do brief
│   ├── inspiration_videos.json            # Vídeos de inspiração (análise de técnicas, peso 2x)
│   ├── brand.json                         # Brand profile for Claude
│   ├── synthesis-template.json            # Síntese role + output structure
│   └── cookies.txt                        # Instagram cookies (Netscape), saved via UI; gitignored
├── context/                               # Background context for Claude
├── plans/                                 # Implementation plans
└── .claude/commands/                      # Slash commands (prime, create-plan, implement)
```

---

## App Pages

| Page | Path | Description |
|------|------|-------------|
| Como Funciona | `/` | Fluxo + checklist de setup |
| Vídeos | `/videos` | Biblioteca: filtro Por analisar/Analisados; seleciona pendentes + Config → **Analisar** (Gemini+Claude). Analisados mostram Analysis, Visual, Concepts |
| Recolher Vídeos | `/recolher` | **Por Categoria** ou **Por URL** — só recolhe (sem AI) |
| Síntese | `/sintese` | Relatório cross-nicho (Marca + Categorias + vídeos); template editado em Configurações |
| Produção | `/producao` | Script (3 versões + Final) → Secção A (Guia Filmagem) + Vídeos de Inspiração |
| Configurações | `/configuracoes` | Tabs: Marca (nome + Identidade/Posicionamento, Público, Tom/Estratégia/Contexto), Categorias, Criadores (+ cookies IG), Configs, Síntese, Produção |

Rotas antigas (`/run`, `/importar`, `/configs`, `/creators`, `/categorias`, `/marca`) redirecionam para as páginas acima.

> **Nota histórica:** as funcionalidades de geração de clips (Remotion), Clips Manuais e Edição Completa (pipeline Python) foram removidas. A app foca-se agora em analisar concorrentes e gerar briefs de produção (script + guia de filmagem).

---

## Commands

### /prime
Initialize a new session with full context awareness.

### /create-plan [request]
Create a detailed implementation plan in `plans/`.

### /implement [plan-path]
Execute a plan step by step.

---

## Critical Instruction: Maintain This File

After any change to the workspace, ask:
1. Does this change add new functionality?
2. Does it modify the workspace structure documented above?
3. Should a new command be listed?
4. Does context/ need updates?

If yes, update the relevant sections.

---

## Session Workflow

1. **Start**: Run `/prime` to load context
2. **Work**: Use commands or direct Claude with tasks
3. **Plan changes**: Use `/create-plan` before significant additions
4. **Execute**: Use `/implement` to execute plans
5. **Maintain**: Claude updates CLAUDE.md and context/ as the workspace evolves

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
