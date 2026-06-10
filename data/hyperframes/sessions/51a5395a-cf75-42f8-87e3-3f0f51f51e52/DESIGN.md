# DESIGN.md — DOORS

## Paleta de Cores
- **Primária:** `#1A1A2E` — fundo principal; profundidade e autoridade sem ser preto puro
- **Secundária:** `#C9A84C` — dourado mate; acento em CTAs, valores monetários e palavras-chave; evoca confiança e valor, não luxo ostensivo
- **Fundo alternativo:** `#F4F1EC` — off-white quente; frames de contexto, slides de "resposta calma" após o hook
- **Texto principal:** `#EDEDE9` — branco sujo; mais suave do que branco puro, não agride no escuro
- **Texto sobre fundo claro:** `#1A1A2E` — consistência, não reinventa
- **Alerta/Tensão:** `#C0392B` — vermelho tijolo; uso cirúrgico — máx. 1x por vídeo, em dados de impacto ("40.000 €", "sem contrato assinado")

---

## Tipografia

- **Título / Hook:** `Syne`, Bold (700), 72–96px — geométrica, sem serifas, tensão contemporânea; lettering que ocupa espaço sem gritar
- **Corpo / Narração:** `Inter`, Regular (400) / Medium (500), 28–36px — leiturabilidade máxima em mobile, sem personalidade excessiva que distraia
- **Destaque / Overlay de dado:** `Syne`, ExtraBold (800), uppercase, tracking +0.05em — para valores monetários, estatísticas, palavras isoladas em destaque ("VERIFICADO", "40 000 €", "3 PROPOSTAS")
- **Label / Rodapé / Handle:** `Inter`, Light (300), 20px, uppercase, tracking +0.12em

---

## Identidade Visual

- **Estilo geral:** Editorial sério com pulso humano — não é fintech fria nem lifestyle de revista. É como uma peça de jornalismo visual: frames limpos, hierarquia clara, sem decoração que não trabalhe. A estética serve o argumento.
- **Mood:** `contido`, `direto`, `confiável`, `arquitectónico`
- **Referência visual:**
  - **Bloomberg Originals / Bloomberg Quicktake** — uso de texto como estrutura narrativa, paleta escura com acentos dourados/âmbar, cortes que respiram, dados que surgem como facto não como decoração
  - **Romain Diant (criador LinkedIn/Instagram, sector imobiliário francês)** — câmara estática ou movimento muito controlado, fala direta à câmara sem energia performativa, texto minimalista que sublinha não substitui a voz

---

## Padrões Extraídos das Referências

> *(Sem referências de vídeo seleccionadas. Padrões inferidos a partir do brief, tom de voz e posicionamento da marca.)*

- **Ritmo de cortes:** Lento no hook (deixa o silêncio trabalhar — 0.5s de pausa após frase de abertura antes do próximo corte), acelera ligeiramente no meio para dados/factos, volta a abrandar na resolução. Nunca ritmo de reels de entretenimento — cada corte tem motivo editorial.
- **Estilo de hook:** Afirmação sem explicação imediata. A câmara não pisca, o texto aparece após a voz — não em simultâneo. Cria tensão de 1–2 segundos antes de confirmar o que foi dito com overlay. Variante A escolhida ("Pagas quarenta mil euros. E não sabes nada sobre quem contrataste.") — split em dois momentos visuais distintos.
- **Uso de texto/overlay:** Texto escasso e cirúrgico. Máx. 3–5 palavras por frame de overlay. Números sempre em destaque isolado (`#C9A84C` sobre `#1A1A2E`). Nunca legenda completa da fala — só o que amplifica, não o que duplica. Entrada por fade rápido (150ms) ou scale subtil de 95%→100%.
- **Cor dominante nos vídeos de referência:** Escuro quente (não azul frio nem preto absoluto) com acento âmbar/dourado para hierarquia de informação — padrão consistente em vídeo financeiro/imobiliário de credibilidade alta.

---

## Notas para Composição HTML

**Resolução alvo:** `1080 × 1920 px` (portrait — Instagram Reels, TikTok, YouTube Shorts)

**Font stack CSS sugerido:**
```css
/* Import */
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&family=Inter:wght@300;400;500&display=swap');

/* Variáveis */
:root {
  --font-display: 'Syne', sans-serif;
  --font-body:    'Inter', sans-serif;

  --color-bg:       #1A1A2E;
  --color-bg-alt:   #F4F1EC;
  --color-accent:   #C9A84C;
  --color-text:     #EDEDE9;
  --color-text-dark:#1A1A2E;
  --color-alert:    #C0392B;

  --tracking-label: 0.12em;
  --tracking-overlay: 0.05em;
}

/* Base frame */
body {
  background-color: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-body);
  font-size: 28px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}

/* Hook / Título */
.hook {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: clamp(64px, 8vw, 96px);
  line-height: 1.05;
  color: var(--color-text);
}

/* Dado em destaque */
.data-overlay {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: clamp(72px, 10vw, 112px);
  text-transform: uppercase;
  letter-spacing: var(--tracking-overlay);
  color: var(--color-accent);
}

/* Label / Handle */
.label {
  font-family: var(--font-body);
  font-weight: 300;
  font-size: 20px;
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  color: var(--color-text);
  opacity: 0.6;
}
```

**Cor de fundo CSS:** `#1A1A2E`

**Animação recomendada:**
```css
/* Entrada de overlay — padrão para texto sobre vídeo */
@keyframes fadeScaleIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.overlay-enter {
  animation: fadeScaleIn 150ms ease-out forwards;
}

/* Saída — para transições entre frames */
@keyframes fadeOut {
  from { opacity: 1; }
  to   { opacity: 0; }
}

.overlay-exit {
  animation: fadeOut 100ms ease-in forwards;
}

/* Dado numérico — entrada com ligeiro slide vertical */
@keyframes slideUpFade {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.data-enter {
  animation: slideUpFade 200ms cubic-bezier(0.22, 1, 0.36, 1) forwards;