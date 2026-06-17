# Setup — video-edit scripts

## System requirements

- **macOS 13+** (or Linux)
- **ffmpeg + ffprobe** — `brew install ffmpeg`
- **Python 3.11+** — `brew install python@3.11`  or `pyenv install 3.11`

## Python environment

```bash
cd scripts/video-edit

# Create venv
python3 -m venv .venv
source .venv/bin/activate

# Install deps
pip install -r requirements.txt
```

The first transcription run downloads the faster-whisper `medium` model (~1.5 GB) automatically and caches it at `~/.cache/huggingface/hub/`.

## Environment variables

Set in `.env` at the project root (already loaded by the Next.js app):

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Used by `polish_transcript.py` and the orchestration API |
| `GEMINI_API_KEY` | Yes | Used for AI image/B-roll generation |
| `WHISPER_MODEL` | No | Model size (default: `medium`). Options: `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_LANG` | No | Language code (default: `pt` for PT-PT). Override: `en`, `es`, etc. |

## Verify

Run the doctor check in the app: **Configurações → Edição → Verificar**

All checks should be green before using Edição Completa.

## Manual transcription test

```bash
source .venv/bin/activate
python3 scripts/transcribe.py /path/to/video.mp4
# → writes words.json to ~/.cache/video-edit/<hash>/words.json
```
