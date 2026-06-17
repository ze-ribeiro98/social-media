import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import type { ProductionTemplate } from "./types";

const FILE = path.join(process.cwd(), "..", "data", "production-template.json");

const DEFAULT: ProductionTemplate = {
  rolePrompt:
    "Tu és um director criativo especializado em short-form video viral para Instagram Reels e TikTok no mercado português. O teu trabalho é transformar um guião base numa instrução de produção executável — precisa, com timestamps reais, enquadramentos exactos e especificações de edição técnicas. Não inventes histórias ou detalhes pessoais do criador — usa [PLACEHOLDER: descrição] para momentos que requerem experiência real do José.",
  scriptInstructions:
    "Estrutura interna de cada versão (pensa nela em silêncio, NÃO a escrevas no output):\n1. OPENER: frase incompleta que força continuar — máx 12 palavras\n2. PROBLEMA PARTILHADO: dor específica e acumulada — o espectador sente que falas com ele\n3. ACÇÃO E RESULTADO: prova concreta, resultado específico — não teoria\n4. FECHO: volta ao tema central — emocional, não CTA\n\nREGRAS: cada fala ≤ 12 palavras | segunda pessoa (tu) | sem listas de 3 em paralelo\nMarca as pausas no texto com [pausa]. As 3 versões devem ser genuinamente diferentes entre si (hook, ângulo, ritmo) — não variações cosméticas.",
  filmingGuideInstructions:
    "Para cada cena indica:\n- Posição do corpo (sentado / de pé / a andar / a apontar)\n- Enquadramento exacto (close-up / médio / aberto) e ângulo (frente / lado / baixo / cima)\n- Movimento de câmara dentro do take (estática / aproxima / roda / desce) — pensado para cortes em edição\n- O que dizer (palavra a palavra, do Script Final) OU indicação de b-roll\n- Expressão e tom emocional\n- Outfit / cenário / props\n- Número recomendado de takes\n\nNo final do guia, inclui OBRIGATORIAMENTE a TABELA-CHECKLIST DE SHOTS (markdown):\n| Nome do Ficheiro | Duração Est. | Takes | O que Dizer/Fazer | Câmara | Outfit |",
  editingSpecInstructions:
    "CONTEXTO: Vídeo para Instagram Reels / TikTok — formato portrait 9:16 (1080×1920px).\n\nSEM BLOCOS DE TEXTO: esta secção NÃO gera legendas, captions, títulos, lower-thirds nem frases de texto — o criador faz isso trivialmente na edição (CapCut/DaVinci). O valor está nas animações visuais complexas e demoradas que dão ar e profundidade ao vídeo: bullets animados a aparecer com transparência, esquemáticos, setas, diagramas e fluxos, gráficos/data-viz, timelines, mockups de UI, bursts e animações de fundo.\n\n- Cada elemento deve ter um propósito claro no storytelling — nunca decoração gratuita. Micro-texto DENTRO de um visual (rótulo de nó, label de barra) é permitido; blocos de texto isolados não.\n- INSPIRAÇÃO: estuda os elementos visuais / animações on-screen extraídos das análises visuais dos vídeos de referência e de inspiração e adapta essas técnicas ao Script Final.\n- NÃO incluir efeitos sonoros (o criador tem biblioteca própria de SFX). Pode sugerir música de fundo (estilo, quando entra, sobre que cenas).\n- Timing e duração concretos em segundos, alinhados com o Script Final.",
  rules:
    "- Replica o RITMO e o FORMAT dos vídeos de referência com mais views\n- Adapta o CONTEÚDO ao script DOORS — nunca o contrário\n- Sé específico nos timestamps\n- Português europeu em todo o conteúdo falado\n- Seguir a escada de CTA do framework estratégico",
};

export function readProductionTemplate(): ProductionTemplate {
  if (!existsSync(FILE)) {
    writeFileSync(FILE, JSON.stringify(DEFAULT, null, 2), "utf-8");
    return DEFAULT;
  }
  const saved = JSON.parse(readFileSync(FILE, "utf-8")) as ProductionTemplate;
  let dirty = false;
  // Migração: templates guardados na era HyperFrames falam de um pipeline que
  // já não existe — substitui pelas instruções actuais (Remotion).
  if (/hyperframes/i.test(saved.editingSpecInstructions || "")) {
    saved.editingSpecInstructions = DEFAULT.editingSpecInstructions;
    dirty = true;
  }
  // Migração v3: a Secção B deixou de gerar blocos de texto/legendas — força o
  // novo foco (só animações visuais) em templates anteriores a esta mudança.
  if (saved.editingSpecInstructions && !/SEM BLOCOS DE TEXTO/i.test(saved.editingSpecInstructions)) {
    saved.editingSpecInstructions = DEFAULT.editingSpecInstructions;
    dirty = true;
  }
  // Migração v2: a ausência de scriptInstructions identifica um template
  // anterior à reestruturação Secção 0/A/B — as semânticas das secções mudaram,
  // por isso as instruções de filmagem/edição voltam aos novos defaults.
  if (!saved.scriptInstructions) {
    saved.scriptInstructions = DEFAULT.scriptInstructions;
    saved.filmingGuideInstructions = DEFAULT.filmingGuideInstructions;
    saved.editingSpecInstructions = DEFAULT.editingSpecInstructions;
    dirty = true;
  }
  if (dirty) writeProductionTemplate(saved);
  return saved;
}

export function writeProductionTemplate(t: ProductionTemplate) {
  writeFileSync(FILE, JSON.stringify(t, null, 2), "utf-8");
}

export { DEFAULT as DEFAULT_PRODUCTION_TEMPLATE };
