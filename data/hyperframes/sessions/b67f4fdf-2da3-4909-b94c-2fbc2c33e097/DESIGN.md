# DESIGN.md — DOORS

## Paleta de Cores
- Primária: `#1A1A2E` — fundo principal; profundidade, seriedade, contraste máximo com elementos brancos
- Secundária: `#C8A96E` — dourado-areia; toque de qualidade e confiança sem ostentação; CTAs, destaques, sublinhados
- Acento: `#E8E0D5` — branco-creme quente; texto principal sobre fundo escuro; evita o branco puro que soa a tech fria
- Fundo alternativo: `#F5F0EB` — para frames "clean" ou cards de profissional em modo claro
- Alerta/Tensão: `#D94F3D` — vermelho-tijolo; usado com contenção — apenas para estatísticas de problema ("63% das obras atrasam")

---

## Tipografia
- **Título / Hook:** `PP Neue Montreal` ou fallback `Inter`, peso `700–800`, tamanho sugerido `72–96px` em 1080×1920 — condensado, ocupa espaço, não grita
- **Corpo / Narração em overlay:** `Inter`, peso `400–500`, tamanho `36–42px`, line-height `1.3` — legível em scrub rápido
- **Destaque / Cifras / Stats:** `PP Neue Montreal`, peso `800`, uppercase, letter-spacing `-0.02em` — números grandes têm impacto visual próprio
- **Caption / Rodapé:** `Inter`, peso `400`, tamanho `24px`, opacidade `60%` — discreto, sem competir

---

## Identidade Visual
- **Estilo geral:** Arquitetura editorial sóbria — plano limpo, tipografia dominante, sem grafismos decorativos; a seriedade do produto reflete-se na austeridade do design, que é quebrada só pelo momento certo de cor ou movimento.
- **Mood:** Confiável, denso, contido, honesto

- **Referência visual:**
  1. **Kinship com Notion / Linear** — interfaces que comunicam seriedade e precisão sem serem frias; paleta escura com acentos dourados/neutros, tipografia grande e respiro generoso
  2. **Estética editorial de *Monocle* ou *Wallpaper**** — nada é supérfluo, cada frame justifica-se; fotografia documental, não lifestyle fabricado; textos tratados como elemento gráfico

---

## Padrões Extraídos das Referências

- **Ritmo de cortes:** Os três vídeos de referência cortam nos primeiros 0–2 segundos para um elemento visualmente dissonante (mulher em cima de mesa, noiva em festa, avó com tesoura gigante). O padrão é: *quebra de expectativa imediata → estabelecimento do contexto → payoff emocional*. Para DOORS: o dissonante é o número concreto ("quarenta mil euros") dito sem preparação — o corte deve acontecer antes da frase terminar ou logo ao ponto final, sem respiro.

- **Estilo de hook:** Todos usam premissa paradoxal ou absurda como abertura — algo que não deveria acontecer mas acontece ("nunca se encontraram mas vão casar", "a avó cortou o ribbon"). Para DOORS, o equivalente é o paradoxo real do setor: *gastares uma fortuna sem nenhuma informação sobre quem contrataste*. O hook não explica — acusa o sistema, não a pessoa.

- **Uso de texto/overlay:** Texto aparece em sincronia direta com a fala — não como legenda passiva, mas como reforço rítmico. Palavras-chave isoladas em tamanho maior, frase completa em tamanho menor. Nos três vídeos, o overlay ocupa entre 20–35% do frame, centrado ou ligeiramente acima do centro (zona de leitura em scroll rápido com polegar na parte inferior do ecrã).

- **Cor dominante nos vídeos de referência:** Tons quentes sobre neutro escuro (@kinso.app — office com luz LED), branco com acentos vibrantes (@ddennishan — festa e neve), bege/creme urbano (@nudeproject — pedra romana e streetwear). Padrão comum: *fundo escuro ou neutro + 1 cor de acento quente*. Alinha diretamente com a paleta DOORS `#1A1A2E` + `#C8A96E`.

---

## Notas para Composição HTML

- **Resolução alvo:** `1080 × 1920px` (portrait — Instagram Reels, TikTok, YouTube Shorts)
- **Safe zone de texto:** margem mínima de `80px` em todos os lados; zona inferior `320px` reservada (UI nativa do Reels sobrepõe)

**Font stack CSS sugerido:**
```css
:root {
  --font-display: 'PP Neue Montreal', 'Inter', system-ui, sans-serif;
  --font-body: 'Inter', system-ui, sans-serif;

  --color-bg:        #1A1A2E;
  --color-primary:   #C8A96E;
  --color-text:      #E8E0D5;
  --color-text-muted:#E8E0D5; /* opacity: 0.55 via alpha ou CSS */
  --color-bg-light:  #F5F0EB;
  --color-alert:     #D94F3D;
}

body {
  font-family: var(--font-body);
  background-color: var(--color-bg);
  color: var(--color-text);
}

.hook-text {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: clamp(64px, 8.5vw, 96px);
  line-height: 1.05;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--color-text);
}

.hook-text .highlight {
  color: var(--color-primary);
}

.body-overlay {
  font-family: var(--font-body);
  font-weight: 500;
  font-size: 38px;
  line-height: 1.3;
  color: var(--color-text);
}

.stat-block {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 120px;
  color: var(--color-alert);
  letter-spacing: -0.04em;
}
```

- **Cor de fundo CSS:** `#1A1A2E`

- **Animação recomendada:**
  - **Hook (texto de abertura):** `scale` — palavra entra a `0.85` e vai a `1.0` em `180ms ease-out`; sem bounce, sem overshooting — peso sem agitação
  - **Transições de frase:** `fade` suave, `opacity 0→1` em `120ms`; nunca wipe lateral (soa a template)
  - **Stats / números grandes:** `counter animation` — o número conta de 0 até ao valor real em `600ms ease-in-out`; para `€40.000` usar incrementos de `€500`
  - **Cuts de B-roll:** corte direto — sem transição; a dureza do corte reforça o tom honesto da marca
  - **Elementos de UI da plataforma (se mostrados):** `slide-up` a partir de `translateY(24px)` com `opacity 0→1` em `240ms ease-out`; imita as micro-animações de produto nativo

---

*Versão 1.0 — para uso interno de produção. Rever após primeiros 3 vídeos publicados com dados de retenção.*