import Anthropic from "@anthropic-ai/sdk";
import type { BrandProfile, Category, SynthesisTemplate, ProductionTemplate } from "./types";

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

const ANTI_SLOP_PATTERNS = `PADRÕES PROIBIDOS — nunca usar em diálogo falado ou escrito:

Estruturas de contraste AI (proibidas):
- "Isso não é X. Isso é Y." e qualquer variação
- "Não é só X, é também Y."
- "By understanding X, you can Y..." e equivalentes PT
- "Whether you're a X, Y, or Z..." e equivalentes PT
- "Pensa em X como [metáfora]..."

Frases de abertura proibidas:
"No mundo de hoje...", "Mais do que nunca...", "Não é segredo que...", "É altura de...", "Imagina que..."

Transições AI (proibidas):
"Dito isto...", "Com isso em mente...", "Vale a pena mencionar...", "No fundo...", "Em essência...", "Em suma...", "Em última análise..."

Verbos AI (substituir por alternativas simples):
transformar → mudar; navegar → gerir; alinhar → juntar; optimizar → melhorar; utilizar → usar; facilitar → ajudar; reforçar → aumentar

Adjectivos AI (substituir por alternativas simples):
robusto → sólido; abrangente → completo; inovador → novo; contínuo → fácil; fundamental → importante; transformador → grande

Palavras de preenchimento (remover completamente):
absolutamente, basicamente, certamente, claramente, definitivamente, essencialmente, extremamente, fundamentalmente, incrivelmente, naturalmente, obviamente, realmente, significativamente, simplesmente, verdadeiramente, ultimamente

Conclusões proibidas:
"Em conclusão...", "Para resumir...", "Em análise final...", "No final do dia...", "Tudo considerado..."

AUTO-TESTE para cada frase de diálogo:
1. Diria isto numa conversa com um amigo?
2. Soa natural se lido em voz alta?
3. Tem a mesma estrutura de uma frase anterior?`;

const FEW_SHOT_EXAMPLES = `EXEMPLOS DE REESCRITA — MAUS → BONS (para o contexto de remodelação PT):

MAU: "A remodelação não é um projecto simples — é uma das maiores decisões financeiras da tua vida."
BOM: "Já pediste três orçamentos. Dois não responderam. O terceiro não explicava o que incluía."

MAU: "É crucial que entendas os riscos de contratar profissionais não verificados no mercado actual."
BOM: "Pagas 40 mil euros. E não sabes nada da pessoa que vai entrar na tua casa."

MAU: "Isso não é negócio. Isso é vulnerabilidade."
BOM: "E depois cruzas os dedos. É isto."

MAU: "A plataforma facilita a ligação entre proprietários e profissionais de confiança."
BOM: "Três profissionais verificados. Tu escolhes. O dinheiro só sai quando o trabalho está feito."

PADRÃO: frase concreta (situação real) + frase curta de impacto (facto ou consequência). Nada filosófico.`;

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

TAREFA: Escreve APENAS o script reescrito. Zero instruções de câmara ou edição.

Passo 1 — Padrões extraídos dos vídeos: lista 3-5 padrões de estrutura/timing concretos (ex: "hook é afirmação factual de 5 palavras, não pergunta", "transição é pausa + frase curta").

Passo 2 — Script linha a linha:
• Cada fala ≤ 12 palavras
• Segunda pessoa (tu), presente, activo
• Hook: situação concreta real (não "imagina que", não pergunta genérica)
• Sem listas de 3 elementos em paralelo
• Sem conclusão filosófica no final
• Aplica TODOS OS PADRÕES PROIBIDOS`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const block = message.content[0];
  return block.type === "text" ? block.text : "";
}

async function generateTechnicalBrief(
  params: ProductionBriefParams,
  scriptReescrito: string,
  client: Anthropic
): Promise<{ filmingGuide: string; editingSpec: string }> {
  const categoriesSection = params.categoryGroups
    .map(({ displayName, productionRole, synthesisPrompt, videos }) => {
      const videosText = videos
        .map((v) => {
          const visualSection = v.visualAnalysis
            ? `\nANÁLISE VISUAL ESTRUTURADA:\n${v.visualAnalysis}`
            : "";
          return `---\nCRIADOR: @${v.creator} | VIEWS: ${v.views.toLocaleString("pt-PT")}\nANÁLISE GEMINI:\n${v.analysis}${visualSection}`;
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

  const prompt = `${params.template.rolePrompt}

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
PLATAFORMA: ${platformLabel}

TUA TAREFA — GERA O BRIEF TÉCNICO em DUAS SECÇÕES:

SECÇÃO A — FILMING GUIDE
${params.template.filmingGuideInstructions}

SECÇÃO B — EDITING SPEC
${params.template.editingSpecInstructions}

REGRAS:
${params.template.rules}`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });

  const block = message.content[0];
  const fullText = block.type === "text" ? block.text : "";

  const sectionBIndex = fullText.search(/SECÇÃO B\s*[—–-]/i);
  return {
    filmingGuide: sectionBIndex === -1 ? fullText.trim() : fullText.slice(0, sectionBIndex).trim(),
    editingSpec: sectionBIndex === -1 ? "" : fullText.slice(sectionBIndex).trim(),
  };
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

TAREFA: Cria um script ORIGINAL de raiz para este vídeo. Zero instruções de câmara ou edição.

Passo 1 — Padrões extraídos dos vídeos: lista 3-5 padrões de estrutura/timing concretos que vais aplicar.

Passo 2 — Script linha a linha:
• Duração alvo: ${params.targetDuration}
• Cada fala ≤ 12 palavras
• Segunda pessoa (tu), presente, activo
• Hook: situação concreta real (não "imagina que", não pergunta genérica)
• Sem listas de 3 elementos em paralelo
• Sem conclusão filosófica no final
• Aplica TODOS OS PADRÕES PROIBIDOS
• O script deve ser totalmente original — NÃO é uma adaptação de nenhum vídeo existente`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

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
