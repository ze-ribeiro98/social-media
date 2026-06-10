import Anthropic from "@anthropic-ai/sdk";
import type { BrandProfile, Category, SynthesisTemplate, ProductionTemplate } from "./types";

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

export interface ProductionBriefParams {
  frameworkContent: string;
  brandProfile: BrandProfile;
  template: ProductionTemplate;
  scriptTitle: string;
  scriptContent: string;
  targetDuration: string;
  platform: string;
  creativityLevel?: "fiel" | "equilibrado" | "criativo";
  categoryGroups: Array<{
    displayName: string;
    productionRole: string;
    synthesisPrompt: string;
    videos: Array<{ creator: string; views: number; analysis: string; visualAnalysis?: string }>;
  }>;
}

function formatBrandContext(brand: BrandProfile): string {
  return `Nome: ${brand.name}
Descrição: ${brand.shortDescription}
Missão: ${brand.mission}
Posicionamento: ${brand.positioning}
Público-alvo: ${brand.targetAudience}
Diferenciais: ${brand.differentials}
Tom de voz: ${brand.toneOfVoice}
Contexto adicional: ${brand.extraContext}`;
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

async function generateNaturalScript(
  params: ProductionBriefParams,
  client: Anthropic
): Promise<string> {
  const creativityNote =
    params.creativityLevel === "fiel"
      ? "Mantém o script quase inalterado. Só corrige linguagem óbviamente artificial. Preserva todas as frases originais."
      : params.creativityLevel === "criativo"
      ? "Reescreve completamente. Só o tema/assunto é obrigatório. Muda hook, estrutura, vocabulário, tudo."
      : "Mantém o tema e CTA. Reescreve as falas para soarem coloquiais e directas como alguém a falar.";

  // Pass top videos per category with truncated analysis for focus
  const videoPatterns = params.categoryGroups
    .map(({ displayName, productionRole, videos }) => {
      const topVideos = videos.slice(0, 5);
      const patternsText = topVideos
        .map((v) => `@${v.creator} (${v.views.toLocaleString("pt-PT")} views):\n${v.analysis.slice(0, 600)}`)
        .join("\n---\n");
      return `CATEGORIA: ${displayName} | PAPEL: ${productionRole || "não definido"}\n${patternsText}`;
    })
    .join("\n\n════\n\n");

  const prompt = `${params.template.rolePrompt}

VOZ DO CRIADOR — José:
Português europeu, Porto/Braga, ~30 anos, fundador de startup no sector de remodelação.
Fala como um amigo de dentro do sector que te diz o que realmente precisas de saber.
Frases curtas. Pausa antes de concluir. Nunca explica demais.
Dados reais quando fazem sentido. Zero jargão de startup.
Vocabulário coloquial PT europeu: "pá", "é que", "olha", "já sabes como é", "não brinques"
Tom: sério mas próximo. Honesto. Directo.

CONTEXTO DE PRODUÇÃO — CRIADOR SOLO/INICIANTE:
O criador grava sozinho, sem equipa. Optimiza o script para que seja possível filmar tudo em 30–45 minutos, idealmente com um único setup de câmara. O script não deve exigir mais de 5–6 clips distintos no total.

MARCA:
${formatBrandContext(params.brandProfile)}

SCRIPT BASE — ${params.scriptTitle}:
${params.scriptContent}

NÍVEL DE CRIATIVIDADE: ${creativityNote}

VÍDEOS DE REFERÊNCIA — extrai padrões de estrutura e timing:
${videoPatterns}

${ANTI_SLOP_PATTERNS}

${FEW_SHOT_EXAMPLES}

NATURAL SCRIPT — 4 PASSOS OBRIGATÓRIOS:
1. OPENER: frase incompleta que força continuar (3 variantes, escolhe 1 — máx 12 palavras)
2. PROBLEMA PARTILHADO: dor específica e acumulada — o espectador sente que falas com ele
3. ACÇÃO E RESULTADO: prova concreta, resultado específico — não teoria
4. FECHO: volta ao tema central — emocional, não CTA

REGRAS: cada fala ≤ 12 palavras | segunda pessoa (tu) | sem listas de 3 em paralelo | aplica PROIBIDO acima

TAREFA: Escreve APENAS o script reescrito. Zero câmara ou edição.
Pré-escrita — One Thing: ideia central em 1 frase ("Eu acredito que...").
Opener — 3 variantes + qual escolhes e porquê (1 linha).
Padrões — 3-5 padrões de estrutura/timing dos vídeos de referência.
Script — linha a linha nos 4 passos acima.`;

  const message = await callWithRetry(() =>
    client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    })
  );

  const block = message.content[0];
  return block.type === "text" ? block.text : "";
}

function buildTechnicalBriefContext(
  params: ProductionBriefParams,
  scriptReescrito: string
): { categoriesSection: string; platformLabel: string; baseContext: string } {
  const categoriesSection = params.categoryGroups
    .map(({ displayName, productionRole, synthesisPrompt, videos }) => {
      const topVideos = videos.slice(0, 5);
      const videosText = topVideos
        .map((v) => {
          const visualSection = v.visualAnalysis
            ? `\nANÁLISE VISUAL ESTRUTURADA:\n${v.visualAnalysis.slice(0, 500)}`
            : "";
          return `---\nCRIADOR: @${v.creator} | VIEWS: ${v.views.toLocaleString("pt-PT")}\nANÁLISE GEMINI:\n${v.analysis.slice(0, 1000)}${visualSection}`;
        })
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

  const baseContext = `${params.template.rolePrompt}

CONTEXTO DE PRODUÇÃO — CRIADOR SOLO/INICIANTE:
O José grava sozinho, sem equipa, num bloco de 30–45 minutos. O brief deve minimizar o número de clips distintos (máximo 5–6), evitar mudanças de outfit desnecessárias, preferir um único setup de câmara com cortes internos, e indicar quando clips podem ser gravados no mesmo take.

CONTEXTO DA MARCA:
${formatBrandContext(params.brandProfile)}

FRAMEWORK ESTRATÉGICO:
${params.frameworkContent}

SCRIPT APROVADO — ${params.scriptTitle}:
(FIXO. NÃO alteres as falas. Usa como referência exacta para todos os timestamps e cenas.)
${scriptReescrito}

CATEGORIAS DE REFERÊNCIA (timing, cortes, enquadramentos):
${categoriesSection}

DURAÇÃO ALVO: ${params.targetDuration}
PLATAFORMA: ${platformLabel}`;

  return { categoriesSection, platformLabel, baseContext };
}

async function generateFilmingGuide(
  params: ProductionBriefParams,
  scriptReescrito: string,
  client: Anthropic
): Promise<string> {
  const { baseContext } = buildTechnicalBriefContext(params, scriptReescrito);

  const prompt = `${baseContext}

TUA TAREFA — GERA APENAS A SECÇÃO A:

SECÇÃO A — FILMING GUIDE
${params.template.filmingGuideInstructions}

REGRAS:
${params.template.rules}`;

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

async function generateEditingSpec(
  params: ProductionBriefParams,
  scriptReescrito: string,
  filmingGuide: string,
  client: Anthropic
): Promise<string> {
  const { baseContext } = buildTechnicalBriefContext(params, scriptReescrito);

  const prompt = `${baseContext}

FILMING GUIDE JÁ GERADO — os src= da Editing Spec devem bater EXACTAMENTE com os filenames da tabela de shots abaixo:
${filmingGuide}

TUA TAREFA — GERA APENAS A SECÇÃO B:

SECÇÃO B — EDITING SPEC
${params.template.editingSpecInstructions}

REGRAS:
${params.template.rules}`;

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

async function generateTechnicalBrief(
  params: ProductionBriefParams,
  scriptReescrito: string,
  client: Anthropic
): Promise<{ filmingGuide: string; editingSpec: string }> {
  const filmingGuide = await generateFilmingGuide(params, scriptReescrito, client);
  const editingSpec = await generateEditingSpec(params, scriptReescrito, filmingGuide, client);
  return { filmingGuide, editingSpec };
}

export async function generateProductionBrief(
  params: ProductionBriefParams
): Promise<{ scriptReescrito: string; filmingGuide: string; editingSpec: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const client = new Anthropic({ apiKey });

  // Step 1: focused script generation (small prompt, language-only task)
  const scriptReescrito = await generateNaturalScript(params, client);

  // Step 2: technical brief from approved script (no language creativity needed)
  const { filmingGuide, editingSpec } = await generateTechnicalBrief(params, scriptReescrito, client);

  return { scriptReescrito, filmingGuide, editingSpec };
}

export interface ScriptFromScratchParams {
  briefHint: string;
  frameworkContent: string;
  brandProfile: BrandProfile;
  template: ProductionTemplate;
  targetDuration: string;
  platform: string;
  creativityLevel?: "fiel" | "equilibrado" | "criativo";
  categoryGroups: Array<{
    displayName: string;
    productionRole: string;
    synthesisPrompt: string;
    videos: Array<{ creator: string; views: number; analysis: string; visualAnalysis?: string }>;
  }>;
}

async function generateScriptFromScratch(
  params: ScriptFromScratchParams,
  client: Anthropic
): Promise<string> {
  const videoPatterns = params.categoryGroups
    .map(({ displayName, productionRole, videos }) => {
      const topVideos = videos.slice(0, 5);
      const patternsText = topVideos
        .map((v) => `@${v.creator} (${v.views.toLocaleString("pt-PT")} views):\n${v.analysis.slice(0, 600)}`)
        .join("\n---\n");
      return `CATEGORIA: ${displayName} | PAPEL: ${productionRole || "não definido"}\n${patternsText}`;
    })
    .join("\n\n════\n\n");

  const creativityNote =
    params.creativityLevel === "fiel"
      ? "Segue de perto a estrutura mais usada nos vídeos de referência. Mínima inventividade — replica o que funciona."
      : params.creativityLevel === "criativo"
      ? "Máxima liberdade criativa. Estrutura, hook e ritmo podem ser completamente originais — só o tema é fixo."
      : "Adopta padrões de estrutura dos vídeos de referência mas adapta-os naturalmente ao tema e à marca.";

  const prompt = `${params.template.rolePrompt}

VOZ DO CRIADOR — José:
Português europeu, Porto/Braga, ~30 anos, fundador de startup no sector de remodelação.
Fala como um amigo de dentro do sector que te diz o que realmente precisas de saber.
Frases curtas. Pausa antes de concluir. Nunca explica demais.
Dados reais quando fazem sentido. Zero jargão de startup.
Vocabulário coloquial PT europeu: "pá", "é que", "olha", "já sabes como é", "não brinques"
Tom: sério mas próximo. Honesto. Directo.

CONTEXTO DE PRODUÇÃO — CRIADOR SOLO/INICIANTE:
O criador grava sozinho, sem equipa. Optimiza o script para que seja possível filmar tudo em 30–45 minutos, idealmente com um único setup de câmara. O script não deve exigir mais de 5–6 clips distintos no total.

MARCA:
${formatBrandContext(params.brandProfile)}

INDICAÇÃO DO VÍDEO (tema + intenção):
${params.briefHint}

NÍVEL DE CRIATIVIDADE: ${creativityNote}

VÍDEOS DE REFERÊNCIA — extrai padrões de estrutura e timing:
${videoPatterns}

${ANTI_SLOP_PATTERNS}

${FEW_SHOT_EXAMPLES}

NATURAL SCRIPT — 4 PASSOS OBRIGATÓRIOS:
1. OPENER: frase incompleta que força continuar (3 variantes, escolhe 1 — máx 12 palavras)
2. PROBLEMA PARTILHADO: dor específica e acumulada — o espectador sente que falas com ele
3. ACÇÃO E RESULTADO: prova concreta, resultado específico — não teoria
4. FECHO: volta ao tema central — emocional, não CTA

REGRAS: cada fala ≤ 12 palavras | segunda pessoa (tu) | sem listas de 3 em paralelo | aplica PROIBIDO acima

TAREFA: Cria um script ORIGINAL de raiz. Zero câmara ou edição.
Pré-escrita — One Thing: ideia central em 1 frase ("Eu acredito que...").
Opener — 3 variantes + qual escolhes e porquê (1 linha).
Padrões — 3-5 padrões de estrutura/timing dos vídeos de referência.
Script — linha a linha nos 4 passos acima. Duração alvo: ${params.targetDuration}. Script totalmente original — NÃO adaptação de vídeo existente.`;

  const message = await callWithRetry(() =>
    client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    })
  );

  const block = message.content[0];
  return block.type === "text" ? block.text : "";
}

export async function generateProductionBriefFromScratch(
  params: ScriptFromScratchParams
): Promise<{ scriptReescrito: string; filmingGuide: string; editingSpec: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");

  const client = new Anthropic({ apiKey });

  // Step 1: generate original script from hint + viral patterns
  const scriptReescrito = await generateScriptFromScratch(params, client);

  // Step 2: technical brief using the generated script (same flow as regular brief)
  const briefParams: ProductionBriefParams = {
    ...params,
    scriptTitle: `Do Zero — ${params.briefHint.slice(0, 50)}`,
    scriptContent: scriptReescrito,
  };
  const { filmingGuide, editingSpec } = await generateTechnicalBrief(briefParams, scriptReescrito, client);

  return { scriptReescrito, filmingGuide, editingSpec };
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
