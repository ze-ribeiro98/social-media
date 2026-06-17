import type { VisualAnalysis } from "./types";

const GEMINI_UPLOAD_URL = "https://generativelanguage.googleapis.com/upload/v1beta/files";
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
const GEMINI_GENERATE_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const CAPTION_STYLE_SCHEMA = {
  type: "OBJECT",
  properties: {
    weight: { type: "STRING" },
    style_type: { type: "STRING" },
    color: { type: "STRING" },
    background: { type: "STRING" },
  },
  required: ["weight", "style_type", "color"],
};

const VISUAL_ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    hook: {
      type: "OBJECT",
      properties: {
        timestamp: { type: "STRING" },
        visual_description: { type: "STRING" },
        text_on_screen: { type: "STRING" },
        audio_opening: { type: "STRING" },
        hook_type: { type: "STRING" },
      },
      required: ["timestamp", "visual_description", "text_on_screen", "audio_opening", "hook_type"],
    },
    camera_shots: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          timestamp: { type: "STRING" },
          shot_type: { type: "STRING" },
          framing: { type: "STRING" },
          movement: { type: "STRING" },
          movement_detail: { type: "STRING" },
        },
        required: ["timestamp", "shot_type", "framing", "movement"],
      },
    },
    cuts: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          timestamp: { type: "STRING" },
          cut_type: { type: "STRING" },
          from_scene: { type: "STRING" },
          to_scene: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["timestamp", "cut_type", "from_scene", "to_scene", "reason"],
      },
    },
    captions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          timestamp: { type: "STRING" },
          text: { type: "STRING" },
          style: CAPTION_STYLE_SCHEMA,
          animation: { type: "STRING" },
          position: { type: "STRING" },
          duration_seconds: { type: "NUMBER" },
        },
        required: ["timestamp", "text", "style", "animation", "position"],
      },
    },
    on_screen_elements: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          timestamp: { type: "STRING" },
          type: { type: "STRING" },
          description: { type: "STRING" },
          animation: { type: "STRING" },
          purpose: { type: "STRING" },
        },
        required: ["timestamp", "type", "description", "purpose"],
      },
    },
    audio: {
      type: "OBJECT",
      properties: {
        music_genre: { type: "STRING" },
        music_mood: { type: "STRING" },
        tempo_feel: { type: "STRING" },
        energy_level: { type: "STRING" },
        has_voiceover: { type: "BOOLEAN" },
        has_sfx: { type: "BOOLEAN" },
      },
      required: ["music_genre", "music_mood", "tempo_feel", "energy_level", "has_voiceover", "has_sfx"],
    },
    audio_moments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          timestamp: { type: "STRING" },
          type: { type: "STRING" },
          description: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["timestamp", "type", "description", "reason"],
      },
    },
    pacing_info: {
      type: "OBJECT",
      properties: {
        estimated_cuts_per_minute: { type: "NUMBER" },
        overall_pace: { type: "STRING" },
        rhythm_description: { type: "STRING" },
      },
      required: ["estimated_cuts_per_minute", "overall_pace", "rhythm_description"],
    },
    visual_style: {
      type: "OBJECT",
      properties: {
        color_palette: { type: "STRING" },
        lighting: { type: "STRING" },
        aesthetic: { type: "STRING" },
      },
      required: ["color_palette", "lighting", "aesthetic"],
    },
  },
  required: ["hook", "camera_shots", "cuts", "audio", "pacing_info"],
};

export const DEFAULT_VISUAL_ANALYSIS_PROMPT = `Analyze this short-form video (Instagram Reel / TikTok) for VIDEO PRODUCTION purposes. Your analysis will be used by a video editor to replicate production techniques. Be highly specific and technical.

HOOK (first 1-3 seconds):
- timestamp: "0:00"
- visual_description: exactly what the viewer sees in the first 3 seconds (camera angle, subject position, movement)
- text_on_screen: any on-screen text visible in the hook (exact wording)
- audio_opening: first words spoken OR first notable audio (music genre, energy, SFX)
- hook_type: classify as one of — "provocative-statement" / "before-after-reveal" / "question" / "visual-shock" / "social-proof" / "problem-agitate" / "relatable-situation" / "pattern-interrupt" / "product-demo"

CAMERA SHOTS — for each distinct shot:
- timestamp: approximate time (e.g. "0:00", "0:03", "0:12")
- shot_type: "extreme-close-up" / "close-up" / "medium" / "american" (from knees up) / "wide" / "overhead" / "pov"
- framing: how the subject is framed (e.g. "face only", "bust - head to chest", "full body", "hands and product", "product only", "environment/scene")
- movement: "static" / "zoom-in" / "zoom-out" / "pan-left" / "pan-right" / "tilt-up" / "tilt-down" / "cut-to-new-angle" / "handheld-shake" / "tracking"
- movement_detail: describe the movement specifically (e.g. "slow zoom in on face during key line", "fast zoom to product close-up on beat")

CUTS — for every edit/cut:
- timestamp: when the cut occurs
- cut_type: "hard-cut" / "jump-cut" / "match-cut" / "cross-dissolve" / "smash-cut" / "l-cut" / "j-cut" / "wipe"
- from_scene: brief description of what is before the cut
- to_scene: brief description of what is after the cut
- reason: WHY this cut works here — e.g. "follows the music beat", "creates tension before reveal", "emphasizes the key word spoken", "resets visual attention"

CAPTIONS AND ON-SCREEN TEXT — for every text element:
- timestamp: when it first appears
- text: exact text content visible
- style.weight: "bold" / "regular" / "thin"
- style.style_type: "sans-serif-clean" / "serif" / "handwritten" / "display-heavy" / "all-caps-block" / "monospace" / "outline"
- style.color: describe color (e.g. "white with black outline", "yellow bold", "gradient pink-to-purple", "black on white background")
- style.background: "none" / "black-pill" / "white-box" / "blurred-panel" / "colored-box" / "semi-transparent"
- animation: "fade-in" / "slide-in-from-bottom" / "slide-in-from-left" / "pop-scale" / "typewriter" / "already-present" / "reveal-wipe" / "none"
- position: "top" / "top-center" / "center" / "bottom-center" / "bottom" / "full-screen" / "corner"
- duration_seconds: approximately how long it stays visible

ON-SCREEN ELEMENTS — graphics, stickers, emojis, effects (not text captions):
- timestamp: when it appears
- type: "emoji" / "sticker" / "graphic-icon" / "shape" / "particle-effect" / "screen-transition-effect" / "zoom-punch-effect" / "glitch" / "overlay-filter"
- description: what exactly it is and how it looks
- animation: how it moves or appears (e.g. "bounces in from top", "pulses", "swipes screen")
- purpose: why this element is placed here (e.g. "adds humor", "emphasizes reaction", "transition cue", "branding")

AUDIO — overall soundtrack:
- music_genre: genre (e.g. "hip-hop trap", "lo-fi chill", "pop upbeat", "cinematic", "none — voice only")
- music_mood: emotional tone (e.g. "energetic", "melancholic", "inspirational", "tense", "playful", "neutral")
- tempo_feel: "very-slow" / "slow" / "medium" / "fast" / "very-fast"
- energy_level: "low" / "medium" / "high" / "intense"
- has_voiceover: true if person speaks to camera or there is narration
- has_sfx: true if any sound effects are present

AUDIO MOMENTS — for each notable audio event:
- timestamp: when it occurs
- type: "music-starts" / "music-fades-out" / "sfx" / "silence" / "beat-drop" / "music-changes" / "voice-enters" / "voice-exits" / "music-swells" / "audio-cut"
- description: what exactly happens (e.g. "bass drop coincides with fast zoom cut", "music lowers 50% when spoken line starts", "whoosh SFX on caption slide-in")
- reason: WHY this audio moment was placed here (e.g. "beat drop emphasizes the reveal", "silence creates suspense before CTA", "sfx reinforces the visual animation")

PACING:
- estimated_cuts_per_minute: your best estimate (number)
- overall_pace: "very-slow" / "slow" / "medium" / "fast" / "very-fast"
- rhythm_description: how the pacing and rhythm create the video's energy and keep attention

VISUAL STYLE:
- color_palette: describe the dominant colors and their mood contribution
- lighting: "natural-soft" / "ring-light-direct" / "studio-professional" / "low-key" / "outdoor-daylight" / "backlit" / "neon" / "mixed"
- aesthetic: the overall visual identity (e.g. "clean minimal white background", "gritty urban street", "warm aspirational lifestyle", "high-contrast social media pop")`;

// Alias for use in the pipeline — the prompt above is the exported default
const STRUCTURED_ANALYSIS_PROMPT = DEFAULT_VISUAL_ANALYSIS_PROMPT;

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
  return key;
}

export async function uploadVideo(
  videoBuffer: Buffer,
  mimeType: string
): Promise<{ uri: string; mimeType: string }> {
  const key = getApiKey();

  const response = await fetch(`${GEMINI_UPLOAD_URL}?key=${key}`, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Command": "start, upload, finalize",
      "X-Goog-Upload-Header-Content-Length": String(videoBuffer.length),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": mimeType,
    },
    body: new Uint8Array(videoBuffer),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gemini upload error ${response.status}: ${text}`);
  }

  const data = await response.json();
  const fileName = data.file.name; // e.g. "files/abc123"
  const fileUri = data.file.uri;
  const fileMimeType = data.file.mimeType;

  // Poll until file is ACTIVE (Gemini needs to process the upload)
  await waitForFileActive(fileName);

  return { uri: fileUri, mimeType: fileMimeType };
}

async function waitForFileActive(fileName: string, maxWaitMs = 120000): Promise<void> {
  const key = getApiKey();
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${key}`
    );

    if (!response.ok) {
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }

    const data = await response.json();
    const state = data.state;

    if (state === "ACTIVE") return;
    if (state === "FAILED") throw new Error(`Gemini file processing failed for ${fileName}`);

    // Still PROCESSING — wait and retry
    await new Promise((r) => setTimeout(r, 3000));
  }

  throw new Error(`Gemini file ${fileName} did not become ACTIVE within ${maxWaitMs / 1000}s`);
}

export async function analyzeVideo(
  fileUri: string,
  mimeType: string,
  analysisPrompt: string,
  maxRetries = 3
): Promise<string> {
  const key = getApiKey();

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(`${GEMINI_GENERATE_URL}?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { fileData: { fileUri, mimeType } },
                { text: analysisPrompt },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        if (attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        throw new Error(`Gemini analysis error ${response.status}: ${text}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      // Strip everything before first # (same as n8n workflow)
      const hashIndex = text.indexOf("#");
      return hashIndex >= 0 ? text.substring(hashIndex) : text;
    } catch (error) {
      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      throw error;
    }
  }

  throw new Error("Gemini analysis failed after retries");
}

export async function analyzeVideoStructured(
  fileUri: string,
  mimeType: string,
  maxRetries = 3,
  customPrompt?: string
): Promise<VisualAnalysis> {
  const prompt = customPrompt?.trim() || STRUCTURED_ANALYSIS_PROMPT;
  const key = getApiKey();

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(`${GEMINI_GENERATE_URL}?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { fileData: { fileUri, mimeType } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: VISUAL_ANALYSIS_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        if (attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        throw new Error(`Gemini structured analysis error ${response.status}: ${text}`);
      }

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      return JSON.parse(rawText) as VisualAnalysis;
    } catch (error) {
      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      throw error;
    }
  }

  throw new Error("Gemini structured analysis failed after retries");
}

// ---------------------------------------------------------------------------
// Análise de vídeos de inspiração — focada em TÉCNICAS de produção (não em
// geração de conceitos). Alimenta o editing brief com peso extra.
// ---------------------------------------------------------------------------

export interface InspirationAnalysis {
  hook_timestamps: number[];
  cut_timestamps: number[];
  pacing_bpm?: number;
  text_on_screen: string[];
  transitions: string[];
  visual_style: string;
  key_techniques: string[];
  why_viral: string;
}

const INSPIRATION_ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    hook_timestamps: { type: "ARRAY", items: { type: "NUMBER" } },
    cut_timestamps: { type: "ARRAY", items: { type: "NUMBER" } },
    pacing_bpm: { type: "NUMBER" },
    text_on_screen: { type: "ARRAY", items: { type: "STRING" } },
    transitions: { type: "ARRAY", items: { type: "STRING" } },
    visual_style: { type: "STRING" },
    key_techniques: { type: "ARRAY", items: { type: "STRING" } },
    why_viral: { type: "STRING" },
  },
  required: [
    "hook_timestamps",
    "cut_timestamps",
    "text_on_screen",
    "transitions",
    "visual_style",
    "key_techniques",
    "why_viral",
  ],
};

const INSPIRATION_ANALYSIS_PROMPT = `Analisa este vídeo de forma extremamente detalhada para identificar TÉCNICAS de produção.
Retorna um JSON estruturado com:
{
  "hook_timestamps": [segundos onde há hooks visuais fortes],
  "cut_timestamps": [todos os cortes em segundos],
  "pacing_bpm": [batidas por minuto estimadas],
  "text_on_screen": ["todos os textos visíveis"],
  "transitions": ["tipo de transição em cada corte"],
  "visual_style": "descrição do estilo visual em 2-3 frases",
  "key_techniques": ["lista das 5-7 técnicas mais importantes"],
  "why_viral": "explicação em 2-3 frases do porque é viral"
}
Responde APENAS com o JSON, sem texto adicional.`;

export async function analyzeInspirationVideo(
  fileUri: string,
  mimeType: string,
  maxRetries = 3
): Promise<InspirationAnalysis> {
  const key = getApiKey();

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(`${GEMINI_GENERATE_URL}?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { fileData: { fileUri, mimeType } },
                { text: INSPIRATION_ANALYSIS_PROMPT },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: INSPIRATION_ANALYSIS_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        if (attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        throw new Error(`Gemini inspiration analysis error ${response.status}: ${text}`);
      }

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      return JSON.parse(rawText) as InspirationAnalysis;
    } catch (error) {
      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      throw error;
    }
  }

  throw new Error("Gemini inspiration analysis failed after retries");
}
