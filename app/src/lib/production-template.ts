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
    "CONTEXTO: Vídeo para Instagram Reels / TikTok — formato portrait 9:16 (1080×1920px). Todos os padrões visuais devem ser pensados para ecrã vertical.\n\nGera um Creative Brief LIGEIRO para produção de vídeo com HyperFrames. NÃO incluis timings, nomes de ficheiro, track indices, data-start, data-duration nem qualquer detalhe técnico de edição. Esse trabalho é feito mais tarde com HyperFrames.\n\nFormato OBRIGATÓRIO (4 secções):\n\n## SCRIPT APROVADO\n[Cola o script reescrito palavra a palavra, sem qualquer alteração]\n\n## MARCA\nNome: [nome da marca]\nMissão: [missão em 1 frase]\nTom de voz: [3-4 adjectivos]\nPúblico-alvo: [quem são]\n\n## PADRÕES VISUAIS (extraído dos vídeos de referência)\nAnalisa os vídeos fornecidos e extrai APENAS padrões de ALTO NÍVEL:\n- Ritmo: [ex: \"Cortes rápidos a cada 2-3s\" ou \"Planos longos com respiração\"]\n- Hook: [ex: \"Pergunta directa visual nos primeiros 2s\" ou \"Declaração bold\"]\n- Cor/Ambiente: [ex: \"Escuro, alto contraste, tons quentes\" ou \"Claro, minimalista\"]\n- Texto: [ex: \"Legenda grande bold uppercase, centralizada\" ou \"Overlay subtil no canto\"]\n- Energia: [ex: \"Alta, urgente, sem pausa\" ou \"Calmo, reflexivo\"]\n- Estrutura: [ex: \"Hook → problema → revelação → CTA\" em X beats]\n\n## TOP REFERÊNCIAS\n(lista os 3-5 vídeos mais relevantes)\n- @criador (Xk views): [1 frase sobre o padrão dominante deste vídeo]\n- @criador2 (Xk views): [1 frase]\n\nNOTA FINAL: Este Creative Brief alimenta os passos de Design, Storyboard e Build do pipeline HyperFrames. Não tens de te preocupar com detalhes técnicos — concentra-te em capturar a essência visual e o ritmo que faz estes vídeos funcionar.",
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
