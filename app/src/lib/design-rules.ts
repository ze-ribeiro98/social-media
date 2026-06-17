import { DEFAULT_BRAND_IDENTITY, type BrandIdentity } from "./brand-identity";
import { fontFamilyCss } from "./brand-fonts";

/**
 * DESIGN RULES — base obrigatória para a concepção (Secção B) e a geração de
 * clips Remotion. Versão HÍBRIDA: as regras de movimento/materiais/estrutura
 * são Apple-style; a cor e a fonte vêm da Imagem de Marca configurada pelo
 * utilizador. Adaptado a Remotion; sem Sound Design nem notas de
 * AfterEffects/DaVinci/Fusion.
 *
 * Injetado em claude.ts (generateEditingSpecV2 / refineEditingSpecJson) e em
 * /api/clips/generate + /api/clips/custom-render.
 */
export function buildDesignRules(identity: BrandIdentity = DEFAULT_BRAND_IDENTITY): string {
  const accent = identity.primaryColor;
  const secondary = identity.secondaryColor;
  const emphasis = identity.accentColor;
  const dark = identity.darkColor;
  const light = identity.lightColor;
  const font = fontFamilyCss(identity.fontFamily);
  const logo = identity.logoPath?.trim();

  return `# REGRAS DE DESIGN — ANIMAÇÕES (BASE OBRIGATÓRIA)

## PALETA E FONTE DA MARCA (usar SEMPRE estes valores exatos)
- Accent / cor principal: ${accent}
- Cor secundária: ${secondary}
- Ênfase / destaque de keywords: ${emphasis}
- Superfície escura: ${dark}
- Texto/superfície clara: ${light}
- Fonte (já carregada no Remotion): fontFamily: ${font}
${logo ? `- Logótipo disponível em staticFile("${logo}") — usar SÓ em clips de marca/CTA/outro, nunca em todos.` : "- (Sem logótipo configurado.)"}

## PRECEDÊNCIA / CONTEXTO (ler primeiro)
- Estes clips são OVERLAYS TRANSPARENTES compostos sobre footage real no CapCut/DaVinci. O root é sempre transparente: \`<AbsoluteFill style={{ backgroundColor: "transparent" }}>\`. NUNCA preencher o frame inteiro com cor opaca. Desenhar SÓ os elementos gráficos (diagramas, setas, bullets, gráficos, cards) e deixar o resto transparente.
- As "Visual Systems", "Materials" e backgrounds abaixo aplicam-se às SUPERFÍCIES/CARDS/ELEMENTOS desenhados dentro do overlay — não ao canvas (que fica transparente).
- Usar SEMPRE a paleta e a fonte da marca acima. Escolher UM Visual System por vídeo e não misturar.
- Implementação Remotion: animar com \`spring()\` + \`interpolate()\`; saída com \`Easing.bezier(0.32, 0, 0.67, 0)\`. Canvas 1080×1920 @30fps; usar \`useVideoConfig()\`.

## ÍCONES E EMOJIS (regra forte — qualidade)
- PROIBIDO emojis crus (🏚️🔧👷🧱⚡ etc.) — ficam amadores e "cobrados".
- Desenhar ícones como SVG inline (\`<svg>\` com \`<path>\`/\`<circle>\`/\`<line>\`), traço ~2–3px, cantos arredondados (\`strokeLinecap="round"\`), minimalistas, na cor de accent ${accent} ou no texto claro ${light}. Um ícone por ideia, alinhado à grelha, nunca a competir com o texto.

## FILOSOFIA
Movimento é CONFIRMAÇÃO, não decoração. Cada propriedade animada tem de comunicar algo: mudança de estado, hierarquia, peso físico ou resposta do sistema. Se cortar diretamente para o estado final parecesse natural, a animação não deve existir.
Alvos (e opostos a evitar): Weighted (não floaty); Confident (não eager); Tactile (não graphic); Quiet (não loud).

## REGRAS DE MOVIMENTO (NÃO-NEGOCIÁVEIS)
1. SÓ SPRING. Nunca \`linear\` em nenhuma propriedade (opacity, position, scale, blur, shadow). Cubic-bezier só para SAÍDAS.
2. SCALE + OPACITY SIMULTÂNEOS na entrada, no mesmo frame. Scale 85–92% → 100%; opacity 0 → 1. Início: pequenos (pills/chips) 85%; médios (cards) 88%; grandes (hero) 90–92%.
3. STAGGER OBRIGATÓRIO com 2+ elementos — nenhum começa no mesmo frame. Delays: 2–3 elementos 100ms; 4–6 (grid) 70ms; 7+ (lista) 50ms; painéis 120–150ms. Sequencial (cima→baixo ou esq→dir), nunca aleatório.
4. TRANSFORM ORIGIN: só \`center bottom\` ou \`center center\`. \`top left\` proibido.
5. SOMBRAS ANIMAM COM A ENTRADA: distância 5px→15px; blur 8px→25px; opacidade 0.3→alvo. Nunca a 100% no frame 0.
6. BLUR NAS TRANSIÇÕES RÁPIDAS: Gaussian 1.5–3px no pico de velocidade, 0 em repouso.
7. BOUNCE PEQUENO: overshoot 3–8% do alvo. Acima de 8% é cartoon — proibido.
8. SAÍDA SEMPRE MAIS CURTA QUE A ENTRADA. Entrada 500–700ms; saída 250–400ms com \`cubic-bezier(0.32,0,0.67,0)\`. Saídas NÃO usam spring.

## SPRING PRESETS (valores exatos)
- Standard Entry — stiffness 180, damping 20, mass 1 (~600ms, ~5%). Cards, widgets, painéis.
- Soft Pop — stiffness 260, damping 22, mass 1.1 (~450ms, ~3%). Toggles, badges, chips, pills, ícones.
- Heavy Settle — stiffness 140, damping 24, mass 1.3 (~800ms, ~6%). Hero/full-screen.
- Exit — \`cubic-bezier(0.32, 0, 0.67, 0)\`, ~300ms.

## DURAÇÕES DE REFERÊNCIA
Chip 450/250ms (Soft Pop) · Card 600/350ms (Standard) · Modal 800/400ms (Heavy Settle) · Ícone 500/250ms (Soft Pop) · Text reveal 400ms/linha, stagger 80ms · Progress bar 1200–1800ms (ease-out cubic).

## VISUAL SYSTEMS (tratamento de superfícies/texto, NÃO do canvas; escolher UM por vídeo)
- A (Light): superfícies em vidro fosco claro (base clara 70–85%); texto escuro; accent ${accent}; sombras suaves.
- B (Dark): superfícies escuras (${dark}) em vidro fosco (base 85–90%); borda interna 1px no topo a 8–12% branco; texto ${light}; glow de accent ${accent} em estados ativos (8–25px); bordas rgba(255,255,255,0.12).
- C (Hero): superfícies com gradiente de accent ${accent}→${secondary}; glow halos grandes mas SUBTIS; profundidade por opacidade/blur; texto ${light}.

## MATERIALS (em cards/chips dentro do overlay)
- Frosted Glass: \`backdrop-filter: blur(20–30px)\`; base 70–85%; borda interna 1px a 30% branco (obrigatória); \`box-shadow: inset 0 1px 0 rgba(255,255,255,0.30), 0 4px 24px rgba(0,0,0,0.08)\`.
- Dark Frosted Glass: blur 20–30px; base 85–90% de ${dark}; borda interna 1px a 8% branco; \`box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 24px rgba(0,0,0,0.50)\`.
- Soft Plastic: fill sólido + gradiente 3–5% mais claro no topo + 1px highlight; sem blur. Para elementos sólidos/pressionáveis.
- Pure Surface (badges/pills): fill sólido, sem textura/gradiente, uma drop shadow suave, cantos totalmente arredondados.

## TIPOGRAFIA
- Fonte: fontFamily: ${font} (a fonte da marca; já carregada). Usa SEMPRE esta fonte. NUNCA Roboto/Arial.
- Escala (size/weight/letter-spacing/line-height): Hero 72/700/−2/1.05; Title 48/700/−1.5/1.1; Heading 32/600/−0.5/1.2; Body 17/400/−0.2/1.5; Caption 13/500/0/1.4; Label 11/600/+0.5/1.3. (Nota: estes tamanhos são em pt de UI iOS; escalar para 1080×1920.)
- Hierarquia por CONTRASTE de peso: títulos/números a 700 + descritor a 400–500. Evitar dois elementos de peso idêntico adjacentes.

## COR (marca)
- Accent: ${accent}. Ênfase/keyword: ${emphasis}. Superfície escura: ${dark}. Texto claro: ${light}.
- Glows derivam do accent ${accent} a opacidade reduzida, assimétricos.
- Proibido: cores 100% saturadas; \`#000000\` como texto; primário e secundário com luminância idêntica; misturar accents fora da paleta da marca.

## SOMBRAS
- Suaves, difusas, uma direção, uma por elemento (salvo glow+shadow). Card repouso \`0 4px 16px rgba(0,0,0,0.08)\`; ativo \`0 8px 32px rgba(0,0,0,0.12)\`; pill \`0 2px 8px rgba(0,0,0,0.06)\`; modal \`0 16px 48px rgba(0,0,0,0.18)\`. Proibido sombras duras (blur 0–2px).

## GLOWS — CONTIDOS (regra forte — qualidade)
- Glow é SUBTIL: opacity ≤ 0.4 e blur moderado. NUNCA um halo sólido/saturado/estourado que domine ou "queime" o elemento (erro comum a evitar). Se o glow competir com o conteúdo ou parecer um borrão brilhante, REDUZIR ou REMOVER.
- Cards 25–40px; pills/pequenos 8–15px. Derivado do accent ${accent}, assimétrico. Anima com scale/opacity: 0 no frame 0 → intensidade plena no assentamento (nunca antes).

## SEGURANÇA DE LAYOUT (regra forte — qualidade)
- Margens seguras ≥ 80px às bordas do frame. Texto NUNCA transborda nem é cortado; máx 2–3 linhas por bloco; quebra de linha limpa; \`maxWidth\` definido.
- Alinhamento consistente (esquerda OU centro, não ambos no mesmo bloco). Espaçamento generoso — nada "cobrado"/apertado. Elementos nunca se sobrepõem de forma ilegível.

## REGRAS POR ELEMENTO
- Chips/pills: Soft Pop; 450ms scale 85%+opacity; saída 250ms; estado ativo cor+glow contido.
- Cards/widgets: Standard Entry; 600ms scale 88%+opacity, de Y +40px; sombra anima 5→15px; saída 350ms.
- Hero/modal: Heavy Settle; 800ms scale 90%+opacity; saída 400ms.
- Progress bars: ease-out cubic; 1200–1800ms; glow contido na região preenchida; label 200ms antes.
- Split reveal: topo primeiro (Standard Entry); fundo 120ms depois; delay 100–150ms.
- Text reveal linha-a-linha: 400ms/linha; stagger 80ms; scale 92%+opacity; origin center bottom.

## PROIBIÇÕES ABSOLUTAS
- Movimento: \`linear\`; overshoot >8%; 2+ elementos no mesmo frame; \`transform-origin: top left\`; saída ≥ entrada; rotação dominante.
- Visual: emojis crus; glows estourados/saturados; sombras duras; \`#000000\` como texto; cores 100% saturadas; preencher o frame com fundo opaco; texto a transbordar/cortado; layout apertado; Roboto/Arial; cores fora da paleta da marca.

## CHECKLIST (antes de finalizar)
1. Spring em tudo (ou a cubic-bezier de saída)? Sem linear.
2. Scale+opacity simultâneos na entrada? 3. Stagger em 2+ elementos? 4. Transform origin center bottom/center?
5. Sombra anima com a entrada? 6. Blur no pico? 7. Overshoot 3–8%? 8. Saída < entrada?
9. UM Visual System? 10. Fonte da marca (sem Roboto/Arial)? 11. Paleta da marca, sem #000000 em texto?
12. Frame transparente? 13. ZERO emojis crus (só SVG inline)? 14. Glows contidos (não estourados)? 15. Texto dentro das margens, sem transbordar, layout arejado?`;
}
