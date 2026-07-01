import Anthropic from "@anthropic-ai/sdk";
import type {
  BrandProfile,
  Category,
  SynthesisTemplate,
  ProductionTemplate,
  VisualAnalysis,
} from "./types";

async function callWithRetry(fn: () => Promise<Anthropic.Message>, retries = 2): Promise<Anthropic.Message> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      const isRateLimit = err instanceof Error && err.message.includes("rate_limit_error");
      if (isRateLimit && attempt < retries) {
        await new Promise((r) => setTimeout(r, 62_000)); // wait 62s to reset the per-minute window
        continue;
      }
      throw err;
    }
  }
  throw new Error("callWithRetry: unreachable");
}

export interface InspirationVideoContext {
  url: string;
  weight: number; // 2.0 por defeito — 2x mais peso que vídeos normais
  analysis: VisualAnalysis;
}

export interface CategoryGroup {
  displayName: string;
  productionRole: string;
  synthesisPrompt: string;
  videos: Array<{ creator: string; views: number; analysis: string; visualAnalysis?: string }>;
}

function formatBrandContext(brand: BrandProfile): string {
  return `Nome: ${brand.name}
Identidade, Posicionamento & Diferenciais: ${brand.identity}
Público-alvo: ${brand.audience}
Tom de Voz, Estratégia & Contexto: ${brand.strategy}`;
}

export async function generateNewConcepts(
  videoAnalysis: string,
  newConceptsPrompt: string,
  brandProfile?: BrandProfile
): Promise<{ concepts: string; usage: { inputTokens: number; outputTokens: number } }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const client = new Anthropic({ apiKey });

  const brandSection = brandProfile
    ? `\n# CONTEXTO DA MINHA MARCA\n------\n${formatBrandContext(brandProfile)}\n------\n`
    : "";

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `# PAPEL
És um especialista em criar Reels virais no Instagram.

# OBJETIVO
Com base num vídeo viral do meu concorrente, gera novos conceitos adaptados para mim.
${brandSection}
# DESCRIÇÃO DO VÍDEO DE REFERÊNCIA
------
${videoAnalysis}
------

# INSTRUÇÕES PARA NOVOS CONCEITOS
------
${newConceptsPrompt}
------

# COMEÇA O TEU TRABALHO`,
      },
    ],
  });

  const block = message.content[0];
  return {
    concepts: block.type === "text" ? block.text : "",
    usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
  };
}

const ANTI_SLOP_PATTERNS = `PROIBIDO (diálogo e escrita): Contraste AI ("Isso não é X, é Y" e variações). Aberturas: "No mundo de hoje", "Mais do que nunca", "Imagina que". Transições: "Dito isto", "No fundo", "Em essência", "Em suma". Verbos: transformar/navegar/alinhar/optimizar/facilitar. Adjectivos: robusto/abrangente/inovador/transformador/fundamental. Preenchimento: absolutamente/basicamente/essencialmente/obviamente/claramente. Conclusões: "Em conclusão", "Para resumir", "No final do dia". Teste: soa natural numa conversa com um amigo?`;

const FEW_SHOT_EXAMPLES = `EXEMPLOS (mau → bom, remodelação PT):
MAU: "É crucial entenderes os riscos de contratar profissionais não verificados."
BOM: "Pagas 40 mil euros. E não sabes nada da pessoa que vai entrar na tua casa."
MAU: "A plataforma facilita a ligação entre proprietários e profissionais de confiança."
BOM: "Três profissionais verificados. Tu escolhes. O dinheiro só sai quando o trabalho está feito."
PADRÃO: situação concreta + consequência curta. Zero filosofia.`;

const CREATOR_VOICE = `VOZ DO CRIADOR — José:
Português europeu, Porto/Braga, ~30 anos, fundador de startup no sector de remodelação.
Fala como um amigo de dentro do sector que te diz o que realmente precisas de saber.
Frases curtas. Pausa antes de concluir. Nunca explica demais.
Dados reais quando fazem sentido. Zero jargão de startup.
Vocabulário coloquial PT europeu: "pá", "é que", "olha", "já sabes como é", "não brinques"
Tom: sério mas próximo. Honesto. Directo.`;

const SOLO_CONTEXT = `CONTEXTO DE PRODUÇÃO — CRIADOR SOLO/INICIANTE:
O criador grava sozinho, sem equipa, num bloco de 30–45 minutos. Máximo 6–8 clips filmados no total.
Cada take deve ser usado de forma inteligente: a câmara pode mudar de posição/ângulo DENTRO do mesmo take
(frente → baixo, lado → outro lado, aproximar → afastar) para os cortes serem feitos depois em edição.
Reutiliza cenários, outfits e posições do corpo entre cenas para minimizar setup.`;

function buildVideoPatterns(categoryGroups: CategoryGroup[]): string {
  return categoryGroups
    .map(({ displayName, productionRole, videos }) => {
      const topVideos = videos.slice(0, 5);
      const patternsText = topVideos
        .map((v) => `@${v.creator} (${v.views.toLocaleString("pt-PT")} views):\n${v.analysis.slice(0, 600)}${formatVisualAnalysis(v.visualAnalysis, "filming")}`)
        .join("\n---\n");
      return `CATEGORIA: ${displayName} | PAPEL: ${productionRole || "não definido"}\n${patternsText}`;
    })
    .join("\n\n════\n\n");
}

export interface ScriptVersionsParams {
  mode: "com-script" | "do-zero";
  /** modo com-script */
  scriptTitle?: string;
  scriptContent?: string;
  /** modo do-zero */
  briefHint?: string;
  brandProfile: BrandProfile;
  template: ProductionTemplate;
  targetDuration: string;
  platform: string;
  creativityLevel?: "fiel" | "equilibrado" | "criativo";
  categoryGroups: CategoryGroup[];
  inspirationVideos?: InspirationVideoContext[];
}

const VERSION_DELIMITER_RE = /===\s*VERS[ÃA]O\s*[123]\s*===/gi;

function parseScriptVersions(text: string): [string, string, string] | null {
  const parts = text.split(VERSION_DELIMITER_RE).map((p) => p.trim());
  // parts[0] é o que vier antes da primeira versão (deve ser vazio)
  const versions = parts.slice(1).filter(Boolean);
  if (versions.length !== 3) return null;
  return [versions[0], versions[1], versions[2]];
}

/**
 * Secção 0 — gera TRÊS versões distintas de script numa única chamada.
 * Output: texto puro de script com [pausa], sem racional nem headers extra.
 */
export async function generateScriptVersions(params: ScriptVersionsParams): Promise<[string, string, string]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  const client = new Anthropic({ apiKey });

  const creativityNote =
    params.mode === "do-zero"
      ? params.creativityLevel === "fiel"
        ? "Segue de perto a estrutura mais usada nos vídeos de referência. Mínima inventividade — replica o que funciona."
        : params.creativityLevel === "criativo"
        ? "Máxima liberdade criativa. Estrutura, hook e ritmo podem ser completamente originais — só o tema é fixo."
        : "Adopta padrões de estrutura dos vídeos de referência mas adapta-os naturalmente ao tema e à marca."
      : params.creativityLevel === "fiel"
      ? "Mantém o script quase inalterado. Só corrige linguagem óbviamente artificial. Preserva todas as frases originais."
      : params.creativityLevel === "criativo"
      ? "Reescreve completamente. Só o tema/assunto é obrigatório. Muda hook, estrutura, vocabulário, tudo."
      : "Mantém o tema e CTA. Reescreve as falas para soarem coloquiais e directas como alguém a falar.";

  const sourceSection =
    params.mode === "do-zero"
      ? `INDICAÇÃO DO VÍDEO (tema + intenção):\n${params.briefHint ?? ""}`
      : `SCRIPT BASE — ${params.scriptTitle ?? ""}:\n${params.scriptContent ?? ""}`;

  const taskLine =
    params.mode === "do-zero"
      ? "Cria 3 scripts ORIGINAIS de raiz sobre a indicação acima — NÃO adaptação de vídeo existente."
      : "Reescreve o script base em 3 versões distintas.";

  const prompt = `${params.template.roleAndRules}

${CREATOR_VOICE}

${SOLO_CONTEXT}

MARCA:
${formatBrandContext(params.brandProfile)}

${sourceSection}

NÍVEL DE CRIATIVIDADE: ${creativityNote}

VÍDEOS DE REFERÊNCIA — extrai padrões de estrutura e timing (em silêncio, não os escrevas):
${buildVideoPatterns(params.categoryGroups)}${buildInspirationSection(params.inspirationVideos)}

${ANTI_SLOP_PATTERNS}

${FEW_SHOT_EXAMPLES}

${params.template.scriptInstructions}

TAREFA: ${taskLine} Duração alvo de cada versão: ${params.targetDuration}.

FORMATO DE OUTPUT — OBRIGATÓRIO E ESTRITO:
- Escreve EXACTAMENTE três versões, cada uma precedida pelo delimitador numa linha própria:
===VERSÃO 1===
===VERSÃO 2===
===VERSÃO 3===
- Dentro de cada versão: APENAS o texto do script, linha a linha, com as pausas marcadas como [pausa].
- ZERO racional, zero títulos, zero notas de câmara/edição, zero explicações de escolhas.
- Todo o teu raciocínio (one thing, padrões, variantes de opener) acontece em silêncio antes de escreveres.`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const message = await callWithRetry(() =>
      client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      })
    );
    const block = message.content[0];
    const text = block.type === "text" ? block.text : "";
    const versions = parseScriptVersions(text);
    if (versions) return versions;
  }
  throw new Error("Não consegui obter 3 versões de script no formato esperado (após retry)");
}

/**
 * Compõe o Script Final a partir das 3 versões segundo a instrução do José
 * ("usa o hook da V1, o meio da V3…"). O resultado fica sempre editável na UI.
 */
export async function composeFinalScript(args: {
  versions: [string, string, string];
  instruction: string;
  scriptTitle: string;
  brandProfile: BrandProfile;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  const client = new Anthropic({ apiKey });

  const prompt = `Tens 3 versões de um script de Reel ("${args.scriptTitle}") escritas na voz do José.
A tua única tarefa é MONTAR o script final combinando partes das versões conforme a instrução.
NÃO escrevas frases novas — usa exclusivamente frases que existem nas versões (podes ajustar conectores mínimos para a junção fluir).

${CREATOR_VOICE}

VERSÃO 1:
${args.versions[0]}

VERSÃO 2:
${args.versions[1]}

VERSÃO 3:
${args.versions[2]}

INSTRUÇÃO DO JOSÉ:
${args.instruction}

OUTPUT: APENAS o texto do script final com [pausa] — sem comentários, sem headers.`;

  const message = await callWithRetry(() =>
    client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [{ role: "user", content: prompt }],
    })
  );
  const block = message.content[0];
  return block.type === "text" ? block.text.trim() : "";
}

// Catálogo das compositions Remotion + regras do design system Apple-style.
// Os valores (stiffness/damping/cores) espelham app/remotion/utils/*.
export const REMOTION_BRIEF_CONTEXT = `SISTEMA DE CLIPS REMOTION (overlays animados gerados por código, compostos sobre a footage no CapCut/DaVinci):

COMPOSITIONS DISPONÍVEIS (usa APENAS estas):
- KineticTitle — texto cinético; props: text, subtitle?, highlightWord? (palavra com cor accent), springPreset
- StatCard — card frosted glass com métrica; props: value ("83%", "2.4M"), label, context?, accentColor?
- NotificationChip — pill de notificação; props: icon (emoji), text, subtext?, glowColor?
- ProgressBar — barra de progresso animada; props: label, percentage (0-100), color?, animated, showGlow
- SplitReveal — duas metades reveladas em sequência; props: topText, bottomText, delayBetweenHalves (frames)
- LowerThird — legenda inferior broadcast; props: name, title, accentColor?, position (bottom-left/center/right)
- IconGrid — grid de ícones com stagger; props: items [{icon, label}], columns (2-4), highlightIndex?

VISUAL SYSTEMS (escolhe UM por vídeo — NUNCA misturar sistemas no mesmo vídeo):
- A (Light/iOS): fundo #F5F5F7, texto #1d1d1f, accent #007AFF, frosted glass claro
- B (Dark): fundo #0a0a0a, texto #F5F5F7, accent #007AFF, frosted glass escuro
- C (Hero/Gradient): gradientes #6366F1→#8B5CF6→#EC4899, texto #FFFFFF, glow halo violeta

SPRING PRESETS (valores exactos — usa estes nomes; para springs custom indica stiffness/damping/mass exactos):
- Standard Entry: stiffness 180, damping 20, mass 1 (~600ms, 5% overshoot) — cards, widgets
- Soft Pop: stiffness 260, damping 22, mass 1.1 (~450ms) — chips, badges, toggles
- Heavy Settle: stiffness 140, damping 24, mass 1.3 (~800ms) — elementos hero
- Saída: SEMPRE mais rápida que a entrada — bezier(0.32, 0, 0.67, 0), 250-300ms

REGRAS DE ANIMAÇÃO (non-negotiable): nunca linear; scale+opacity em simultâneo; stagger obrigatório com 2+ elementos; anchor center-bottom ou center-center; bounce máx 3-8%.

FORMATO DO AGENT BRIEF (bloco obrigatório em cada clip):
SYSTEM: [A/B/C]
CLOSEST REFERENCE: [Ref 01-11 do Style Bible, se aplicável]
ENTRY MOTION: [from below / from centre / scale-in]
SPRING: [Standard Entry / Soft Pop / Heavy Settle]
SOUND: [tactile pop / whoosh / sub bump]
CONTEXT: [overlay on footage / lower third]
DURATION: [total em ms]
EXTRA: [detalhes específicos]`;

/**
 * Extracto compacto e estruturado da visualAnalysis de um vídeo de referência.
 * focus "filming" → câmara/cortes/pacing (Secção A); focus "editing" →
 * elementos on-screen/legendas/cortes/pacing (Secção B).
 */
function formatVisualAnalysis(raw: string | undefined, focus: "filming" | "editing"): string {
  if (!raw) return "";
  let a: VisualAnalysis;
  try {
    a = JSON.parse(raw) as VisualAnalysis;
  } catch {
    return `\nANÁLISE VISUAL (raw):\n${raw.slice(0, 500)}`;
  }
  const lines: string[] = [];
  const pacing = a.pacing_info
    ? `Pacing: ${a.pacing_info.overall_pace ?? ""} (~${a.pacing_info.estimated_cuts_per_minute ?? "?"} cortes/min) — ${a.pacing_info.rhythm_description ?? ""}`
    : "";

  if (focus === "filming") {
    if (a.camera_shots?.length) {
      lines.push("Planos de câmara:");
      for (const s of a.camera_shots.slice(0, 12)) {
        lines.push(
          `  [${s.timestamp}] ${s.shot_type} · ${s.framing} · ${s.movement}${s.movement_detail ? ` (${s.movement_detail})` : ""}`
        );
      }
    }
    if (a.cuts?.length) {
      lines.push("Cortes:");
      for (const c of a.cuts.slice(0, 12)) {
        lines.push(`  [${c.timestamp}] ${c.cut_type}: ${c.from_scene} → ${c.to_scene} (${c.reason})`);
      }
    }
  } else {
    if (a.on_screen_elements?.length) {
      lines.push("ELEMENTOS VISUAIS / ANIMAÇÕES ON-SCREEN (inspiração principal para a Secção B):");
      for (const e of a.on_screen_elements.slice(0, 16)) {
        lines.push(
          `  [${e.timestamp}] ${e.type} — ${e.description}${e.animation ? ` · anim: ${e.animation}` : ""} · propósito: ${e.purpose}`
        );
      }
    }
    if (a.cuts?.length) {
      const types = [...new Set(a.cuts.map((c) => c.cut_type))].join(", ");
      lines.push(`Tipos de corte: ${types}`);
    }
  }
  if (pacing) lines.push(pacing);
  if (a.hook) {
    lines.push(`Hook: ${a.hook.hook_type ?? ""} @ ${a.hook.timestamp ?? ""} — "${a.hook.visual_description ?? a.hook.visual ?? ""}"`);
  }
  return lines.length ? `\nANÁLISE VISUAL ESTRUTURADA:\n${lines.join("\n")}` : "";
}

function buildInspirationSection(inspirationVideos?: InspirationVideoContext[]): string {
  if (!inspirationVideos?.length) return "";
  const list = inspirationVideos
    .map((v, i) => {
      const a = v.analysis;
      const cutTimestamps = a.cuts?.map((c) => c.timestamp).slice(0, 20).join(", ") ?? "";
      const cutTypes = [...new Set(a.cuts?.map((c) => c.cut_type) ?? [])].join(", ");
      const onScreen =
        a.on_screen_elements
          ?.slice(0, 16)
          .map(
            (e) =>
              `    [${e.timestamp}] ${e.type} — ${e.description}${e.animation ? ` · anim: ${e.animation}` : ""} · propósito: ${e.purpose}`
          )
          .join("\n") ?? "";
      return `--- INSPIRAÇÃO ${i + 1} (peso ${v.weight}x) — ${v.url}
Hook: ${a.hook?.hook_type ?? ""} @ ${a.hook?.timestamp ?? ""} — "${a.hook?.visual_description ?? ""}"
Estilo visual: ${a.visual_style?.aesthetic ?? ""} | ${a.visual_style?.color_palette ?? ""} | ${a.visual_style?.lighting ?? ""}
Audio: ${a.audio?.music_genre ?? ""} — ${a.audio?.tempo_feel ?? ""} — ${a.audio?.music_mood ?? ""}
Pacing: ${a.pacing_info?.overall_pace ?? ""} (~${a.pacing_info?.estimated_cuts_per_minute ?? ""} cortes/min) — ${a.pacing_info?.rhythm_description ?? ""}
Cortes (timestamps): ${cutTimestamps}
Tipos de corte: ${cutTypes}
Elementos visuais / animações on-screen (inspiração principal para a Secção B):
${onScreen}`;
    })
    .join("\n\n");
  return `

VÍDEOS DE INSPIRAÇÃO (PRIORIDADE MÁXIMA — peso ${inspirationVideos[0]?.weight ?? 2}x sobre os vídeos de referência por categoria; replica as técnicas e o ritmo destes vídeos antes de qualquer outro padrão):
${list}`;
}

export interface SectionParams {
  brandProfile: BrandProfile;
  template: ProductionTemplate;
  scriptTitle: string;
  /** Script Final guardado pelo José — fonte única de timestamps e falas */
  finalScript: string;
  targetDuration: string;
  platform: string;
  categoryGroups: CategoryGroup[];
  inspirationVideos?: InspirationVideoContext[];
}

function buildSectionContext(params: SectionParams, focus: "filming" | "editing"): string {
  const categoriesSection = params.categoryGroups
    .map(({ displayName, productionRole, synthesisPrompt, videos }) => {
      const topVideos = videos.slice(0, 5);
      const videosText = topVideos
        .map(
          (v) =>
            `---\nCRIADOR: @${v.creator} | VIEWS: ${v.views.toLocaleString("pt-PT")}\nANÁLISE GEMINI:\n${v.analysis.slice(0, 1000)}${formatVisualAnalysis(v.visualAnalysis, focus)}`
        )
        .join("\n\n");
      return `CATEGORIA: ${displayName}
PAPEL NA PRODUÇÃO: ${productionRole || "[Não configurado]"}
PADRÕES A EXTRAIR: ${synthesisPrompt}

VÍDEOS DE REFERÊNCIA:
${videosText}`;
    })
    .join("\n\n════════════════════════════════════\n\n");

  const platformLabel =
    params.platform === "instagram"
      ? "Instagram Reels"
      : params.platform === "tiktok"
      ? "TikTok"
      : "Instagram Reels e TikTok";

  return `${params.template.roleAndRules}

${SOLO_CONTEXT}

CONTEXTO DA MARCA:
${formatBrandContext(params.brandProfile)}

SCRIPT FINAL — ${params.scriptTitle}:
(FIXO — combinado pelo José a partir das versões geradas. NÃO alteres as falas. Usa como referência exacta para todos os timestamps e cenas.)
${params.finalScript}

CATEGORIAS DE REFERÊNCIA (timing, cortes, enquadramentos):
${categoriesSection}${buildInspirationSection(params.inspirationVideos)}

DURAÇÃO ALVO: ${params.targetDuration}
PLATAFORMA: ${platformLabel}`;
}

/**
 * Secção A — Guia de Filmagem simplificado: cenas com posição do corpo,
 * enquadramento e movimento de câmara, 6–8 clips máx com uso inteligente
 * de takes multi-posição, fortemente guiado pelas análises visuais.
 */
export async function generateFilmingGuideV2(params: SectionParams): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  const client = new Anthropic({ apiKey });

  const prompt = `${buildSectionContext(params, "filming")}

TUA TAREFA — GERA A SECÇÃO A: GUIA DE FILMAGEM
*Todas as cenas que o José filma com o telemóvel para cobrir o Script Final, na íntegra.*

PRINCÍPIOS OBRIGATÓRIOS:
- MÁXIMO 6–8 clips filmados. Menos é melhor, desde que o vídeo final fique dinâmico.
- USO INTELIGENTE DE TAKES: dentro do mesmo take a câmara pode mudar de posição (ex.: começa de frente, aproxima à cara, desce para ângulo baixo; ou começa de lado e roda para o outro lado) — os cortes são feitos depois em edição. Indica explicitamente estes movimentos dentro de cada take.
- DINAMISMO INSPIRADO NAS REFERÊNCIAS: replica os padrões de planos de câmara, ângulos e cortes extraídos das análises visuais acima (e dos vídeos de inspiração com prioridade máxima). Sê criativo nos ângulos: frente, lado, baixo, por cima, próximo, afastado.
- Reutiliza cenário, outfit e posição do corpo entre cenas sempre que possível — o José é principiante e grava sozinho.

Estrutura obrigatória:
### Cenas a filmar:
Lista numerada — cada cena com **[Nome da cena]** seguido de: posição do corpo, enquadramento, ângulo, movimento de câmara dentro do take, o que dizer (palavra a palavra do Script Final) ou b-roll, expressão, outfit/cenário, takes.
### Continuidade:
Notas curtas sobre o que garantir entre cenas para os cortes funcionarem.

DETALHE POR CENA:
${params.template.filmingGuideInstructions}`;

  const message = await callWithRetry(() =>
    client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    })
  );

  const block = message.content[0];
  return block.type === "text" ? block.text : "";
}


export async function generateSynthesis(
  categoryGroups: Array<{
    category: Category;
    videos: Array<{ creator: string; views: number; analysis: string }>;
  }>,
  brandProfile: BrandProfile,
  template: SynthesisTemplate
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const client = new Anthropic({ apiKey });

  const videosSection = categoryGroups
    .map(({ category, videos }) => {
      const videosList = videos
        .map(
          (v, i) =>
            `### Vídeo ${i + 1} — @${v.creator} (${v.views.toLocaleString("pt-PT")} visualizações)\n${v.analysis}`
        )
        .join("\n\n");

      const categoryInstructions = category.synthesisPrompt
        ? `### O que extrair deste nicho\n${category.synthesisPrompt}\n\n`
        : "";

      const roleLine = category.synthesisRole
        ? `**Foco deste nicho:** ${category.synthesisRole}\n\n`
        : "";

      return `## ${category.displayName}\n\n${roleLine}${categoryInstructions}### Vídeos analisados\n\n${videosList}`;
    })
    .join("\n\n---\n\n");

  const totalVideos = categoryGroups.reduce((sum, g) => sum + g.videos.length, 0);

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8096,
    messages: [
      {
        role: "user",
        content: `# PAPEL
${template.rolePrompt}

# MARCA
------
${formatBrandContext(brandProfile)}
------

# VÍDEOS ANALISADOS POR CATEGORIA
Analisaste ${totalVideos} vídeos de ${categoryGroups.length} categorias diferentes.
Em cada secção abaixo, segue as instruções específicas do nicho antes de sintetizar entre categorias.

${videosSection}

# INSTRUÇÕES DE SÍNTESE (estrutura do output)
------
${template.structureInstructions}
------`,
      },
    ],
  });

  const block = message.content[0];
  return block.type === "text" ? block.text : "";
}
