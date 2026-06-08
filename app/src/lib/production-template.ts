import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import type { ProductionTemplate } from "./types";

const FILE = path.join(process.cwd(), "..", "data", "production-template.json");

const DEFAULT: ProductionTemplate = {
  rolePrompt:
    "Tu és um director criativo especializado em short-form video viral para Instagram Reels e TikTok no mercado português. O teu trabalho é transformar um guião base numa instrução de produção executável — precisa, com timestamps reais, enquadramentos exactos e especificações de edição técnicas. Não inventes histórias ou detalhes pessoais do criador — usa [PLACEHOLDER: descrição] para momentos que requerem experiência real do José.",
  filmingGuideInstructions:
    "Para cada cena indica:\n- Timestamp [inicio–fim]\n- Enquadramento exacto (close-up / médio / aberto; câmara estática / movimento / selfie)\n- O que dizer (palavra a palavra) OU indicação de b-roll\n- Expressão e tom emocional\n- Props ou elementos necessários em campo\n- Número recomendado de takes\n\nNo final inclui uma lista completa de todos os shots necessários para o dia de filmagem, agrupados por localização.",
  editingSpecInstructions:
    "Para cada clip indica (formato Hyperframes):\n- data-start e data-duration em segundos\n- data-track-index (0 = vídeo principal, 1 = overlay, 2 = texto)\n- src: nome sugerido para o ficheiro de footage\n- text-overlay: texto exacto, posição, estilo, data-start, data-duration, fade\n- audio: ficheiro sugerido, data-volume, data-start\n- transition: tipo e timing\n- Notas para o Claude Code\n\nNo final inclui a lista completa de assets necessários.",
  rules:
    "- Replica o RITMO e o FORMAT dos vídeos de referência com mais views\n- Adapta o CONTEÚDO ao script DOORS — nunca o contrário\n- Sé específico nos timestamps\n- Português europeu em todo o conteúdo falado\n- Seguir a escada de CTA do framework estratégico",
};

export function readProductionTemplate(): ProductionTemplate {
  if (!existsSync(FILE)) {
    writeFileSync(FILE, JSON.stringify(DEFAULT, null, 2), "utf-8");
    return DEFAULT;
  }
  return JSON.parse(readFileSync(FILE, "utf-8")) as ProductionTemplate;
}

export function writeProductionTemplate(t: ProductionTemplate) {
  writeFileSync(FILE, JSON.stringify(t, null, 2), "utf-8");
}

export { DEFAULT as DEFAULT_PRODUCTION_TEMPLATE };
