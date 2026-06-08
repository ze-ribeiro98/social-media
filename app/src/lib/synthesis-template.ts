import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";
import type { SynthesisTemplate } from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "data");
const TEMPLATE_FILE = path.join(DATA_DIR, "synthesis-template.json");

export const DEFAULT_SYNTHESIS_TEMPLATE: SynthesisTemplate = {
  rolePrompt:
    "És um estratega de conteúdo especializado em Reels virais para Instagram. A tua missão é sintetizar aprendizagens de nichos muito diferentes e transformá-las em ideias concretas e originais para uma marca específica.",
  structureInstructions: `Com base em TODOS os vídeos acima, de nichos completamente diferentes, faz o seguinte:

## 1. PADRÕES TRANSVERSAIS
Identifica 3 a 5 padrões que funcionam em múltiplos nichos ao mesmo tempo (ex: "hooks com pergunta desafiante", "estrutura problema → agitação → solução em 30s", etc.). Para cada padrão: nome, como funciona, em que categorias aparece, e nota de transferência para a marca.

## 2. TÉCNICAS ÚNICAS POR CATEGORIA
Para cada categoria, destaca 1 a 2 técnicas que são específicas desse nicho e que ainda não são usadas no setor de obras/remodelação em Portugal. Explica o potencial de transferência para a marca.

## 3. IDEIAS DE REELS PARA A MARCA
Gera 5 a 8 ideias concretas de Reels que combinem técnicas de nichos diferentes. Para cada ideia:
- **Título**: Nome curto e descritivo
- **Inspiração**: Que nicho(s) inspira esta ideia e que técnica específica foi adaptada
- **Hook (primeiros 3 segundos)**: Exato — o que se vê e ouve
- **Estrutura narrativa**: Como o vídeo se desenvolve (em bullets)
- **Formato**: Duração, tipo (talking head / texto / sketch / demo / etc.)
- **Porque funciona para a marca**: Ligação específica ao negócio, ao público-alvo e ao tom de voz

## 4. RECOMENDAÇÃO DE PRIORIDADE
Ordena as 3 ideias mais fortes para testar primeiro, com justificação de 1 linha cada.

Toda a resposta em português europeu. Sem introduções genéricas — vai direto ao conteúdo.`,
};

export function readSynthesisTemplate(): SynthesisTemplate {
  if (!existsSync(TEMPLATE_FILE)) {
    writeSynthesisTemplate(DEFAULT_SYNTHESIS_TEMPLATE);
    return { ...DEFAULT_SYNTHESIS_TEMPLATE };
  }
  const raw = JSON.parse(readFileSync(TEMPLATE_FILE, "utf-8")) as Partial<SynthesisTemplate>;
  return {
    rolePrompt: raw.rolePrompt?.trim() || DEFAULT_SYNTHESIS_TEMPLATE.rolePrompt,
    structureInstructions:
      raw.structureInstructions?.trim() || DEFAULT_SYNTHESIS_TEMPLATE.structureInstructions,
  };
}

export function writeSynthesisTemplate(template: SynthesisTemplate) {
  const dir = path.dirname(TEMPLATE_FILE);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(TEMPLATE_FILE, JSON.stringify(template, null, 2), "utf-8");
}

export function resetSynthesisTemplate(): SynthesisTemplate {
  writeSynthesisTemplate(DEFAULT_SYNTHESIS_TEMPLATE);
  return { ...DEFAULT_SYNTHESIS_TEMPLATE };
}
