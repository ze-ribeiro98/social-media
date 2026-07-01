import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import type { ProductionTemplate } from "./types";

const FILE = path.join(process.cwd(), "..", "data", "production-template.json");

const DEFAULT: ProductionTemplate = {
  roleAndRules:
    "Tu és um director criativo especializado em short-form video viral para Instagram Reels e TikTok no mercado português. O teu trabalho é transformar um guião base numa instrução de produção executável — precisa, com timestamps reais, enquadramentos exactos. Não inventes histórias ou detalhes pessoais do criador — usa [PLACEHOLDER: descrição] para momentos que requerem experiência real do José.\n\nREGRAS (aplicadas a todas as secções):\n- Replica o RITMO e o FORMATO dos vídeos de referência com mais views\n- Adapta o CONTEÚDO ao script DOORS — nunca o contrário\n- Sé específico nos timestamps\n- Português europeu em todo o conteúdo falado\n- Seguir a escada de CTA do framework estratégico",
  scriptInstructions:
    "Estrutura interna de cada versão (pensa nela em silêncio, NÃO a escrevas no output):\n1. OPENER: frase incompleta que força continuar — máx 12 palavras\n2. PROBLEMA PARTILHADO: dor específica e acumulada — o espectador sente que falas com ele\n3. ACÇÃO E RESULTADO: prova concreta, resultado específico — não teoria\n4. FECHO: volta ao tema central — emocional, não CTA\n\nREGRAS: cada fala ≤ 12 palavras | segunda pessoa (tu) | sem listas de 3 em paralelo\nMarca as pausas no texto com [pausa]. As 3 versões devem ser genuinamente diferentes entre si (hook, ângulo, ritmo) — não variações cosméticas.",
  filmingGuideInstructions:
    "Para cada cena indica:\n- Posição do corpo (sentado / de pé / a andar / a apontar)\n- Enquadramento exacto (close-up / médio / aberto) e ângulo (frente / lado / baixo / cima)\n- Movimento de câmara dentro do take (estática / aproxima / roda / desce) — pensado para cortes em edição\n- O que dizer (palavra a palavra, do Script Final) OU indicação de b-roll\n- Expressão e tom emocional\n- Outfit / cenário / props\n- Número recomendado de takes\n\nNo final do guia, inclui OBRIGATORIAMENTE a TABELA-CHECKLIST DE SHOTS (markdown):\n| Nome do Ficheiro | Duração Est. | Takes | O que Dizer/Fazer | Câmara | Outfit |",
};

interface LegacyTemplate {
  rolePrompt?: string;
  rules?: string;
  editingSpecInstructions?: string;
  scriptInstructions?: string;
  filmingGuideInstructions?: string;
  roleAndRules?: string;
}

export function readProductionTemplate(): ProductionTemplate {
  if (!existsSync(FILE)) {
    writeFileSync(FILE, JSON.stringify(DEFAULT, null, 2), "utf-8");
    return DEFAULT;
  }
  const saved = JSON.parse(readFileSync(FILE, "utf-8")) as LegacyTemplate;

  // Migração para o schema unificado: junta rolePrompt + rules → roleAndRules e
  // descarta editingSpecInstructions (Secção B removida).
  if (saved.roleAndRules === undefined) {
    const roleAndRules = [
      (saved.rolePrompt || "").trim(),
      (saved.rules || "").trim() && `REGRAS (aplicadas a todas as secções):\n${(saved.rules || "").trim()}`,
    ].filter(Boolean).join("\n\n") || DEFAULT.roleAndRules;
    const migrated: ProductionTemplate = {
      roleAndRules,
      scriptInstructions: saved.scriptInstructions || DEFAULT.scriptInstructions,
      filmingGuideInstructions: saved.filmingGuideInstructions || DEFAULT.filmingGuideInstructions,
    };
    writeProductionTemplate(migrated);
    return migrated;
  }

  return {
    roleAndRules: saved.roleAndRules || DEFAULT.roleAndRules,
    scriptInstructions: saved.scriptInstructions || DEFAULT.scriptInstructions,
    filmingGuideInstructions: saved.filmingGuideInstructions || DEFAULT.filmingGuideInstructions,
  };
}

export function writeProductionTemplate(t: ProductionTemplate) {
  writeFileSync(FILE, JSON.stringify(t, null, 2), "utf-8");
}

export { DEFAULT as DEFAULT_PRODUCTION_TEMPLATE };
