# DESIGN.md — DOORS

## Paleta de Cores
- **Primária:** `#1A1A1A` — fundo principal; transmite seriedade, peso, confiança. Nunca preto puro.
- **Secundária:** `#C8A96E` — dourado mate/terracota claro; toque de qualidade artesanal sem ostentação. Usado em destaques, underlines e CTAs.
- **Acento:** `#E8E0D5` — creme arquitetónico; fundos alternativos, texto sobre escuro, separadores.
- **Fundo alternativo:** `#F4F1EC` — para frames de contexto ou cards informativos em modo claro.
- **Texto principal:** `#EDEDED` — quase branco; legível sobre escuro sem ser frio.
- **Texto secundário:** `#9A9A8E` — cinzento quente; legendas, metadados, notas de rodapé.
- **Alerta/Tensão:** `#C0392B` — vermelho tijolo; uso pontual em dados de problema (ex: "40 mil euros"). Nunca decorativo.

---

## Tipografia

- **Título / Hook:** `Playfair Display`, Bold 700 — tamanho sugerido 72–96px. Serifa com carácter editorial; ancora o vídeo em credibilidade sem ser corporativo.
- **Subtítulo / Argumento:** `Inter`, SemiBold 600 — 36–48px. Sans-serif neutra de alta legibilidade em ecrã pequeno.
- **Corpo / Overlay corrente:** `Inter`, Regular 400 — 28–32px. Espaçamento de linha 1.4.
- **Destaque / Palavra-chave isolada:** `Playfair Display`, Italic 700, UPPERCASE desligado — usado para uma palavra por frame máximo (ex: *confiança*, *verificados*). Cria ritmo visual.
- **Dados e Números:** `Inter`, Bold 800, uppercase — 80–120px. Os números falam sozinhos; deixa-os dominar o frame.
- **Nota legal / Créditos:** `Inter`, Light 300 — 18px, `#9A9A8E`.

---

## Identidade Visual

- **Estilo geral:** Minimalismo editorial de arquitetura — espaço negativo generoso, tipografia como elemento visual primário, fotografia a apoiar nunca a liderar. A estética serve o argumento, não o contrário.
- **Mood:** sóbrio, honesto, material, contido

- **Referências visuais:**
  - **Kinfolk / Gestalten editorial** — composição centrada, muito espaço branco (aqui adaptado a escuro), tipografia serifa misturada com sans. A sensação de que tudo foi pensado dois vezes.
  - **Stripe / Linear.app** — precisão tipográfica no digital, dados apresentados com confiança, sem efectos desnecessários. O design não tenta convencer — a informação convence.

---

## Padrões Extraídos das Referências

> ⚠️ Nenhuma referência de vídeo foi seleccionada neste projecto. Os padrões abaixo derivam directamente do tom de voz, do script e do posicionamento da marca.

- **Ritmo de cortes:** Lento no arranque — o hook (Variante A) respira. 2–3 segundos por beat de texto. Acelera ligeiramente no meio quando empilha argumentos. Termina com pausa longa antes do CTA. Nunca corte em cada sílaba; esta marca não grita.
- **Estilo de hook:** Facto concreto + tensão implícita. Sem pergunta retórica. Sem música a subir. A frase aterra antes de qualquer som. O espectador lê antes de ouvir — o texto é o hook primário.
- **Uso de texto/overlay:** Uma ideia por frame. Texto centrado verticalmente no terço médio do ecrã (safe zone para Reels). Palavra ou número-chave em destaque, restante texto em peso regular. Nunca mais de 8 palavras visíveis ao mesmo tempo.
- **Cor dominante nos vídeos de referência:** Não aplicável (sem referências). Por coerência com o posicionamento, assume-se dominância de **escuro quente** (`#1A1A1A`) com punctuação a **dourado mate** (`#C8A96E`) — padrão comum em marcas de serviços premium de arquitectura e imobiliário europeu.

---

## Notas para Composição HTML

- **Resolução alvo:** `1080 × 1920px` (portrait — Instagram Reels, TikTok, YouTube Shorts)
- **Safe zone de texto:** padding mínimo de `120px` nos laterais, `200px` no topo e base (evita corte de interface)

**Font stack CSS sugerido:**
```css
/* Import */
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;1,700&family=Inter:wght@300;400;600;800&display=swap');

/* Tokens */
:root {
  --font-display:   'Playfair Display', Georgia, serif;
  --font-body:      'Inter', system-ui, sans-serif;

  --color-bg:       #1A1A1A;
  --color-primary:  #C8A96E;
  --color-cream:    #E8E0D5;
  --color-text:     #EDEDED;
  --color-muted:    #9A9A8E;
  --color-tension:  #C0392B;
}

/* Frame base */
.frame {
  width: 1080px;
  height: 1920px;
  background-color: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-body);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 200px 120px;
  box-sizing: border-box;
}

/* Hook / número grande */
.text-hero {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 96px;
  line-height: 1.05;
  color: var(--color-text);
}

/* Palavra de destaque */
.text-accent {
  color: var(--color-primary);
}

/* Tensão / dado de problema */
.text-tension {
  color: var(--color-tension);
  font-family: var(--font-body);
  font-weight: 800;
}

/* Corpo de overlay */
.text-body {
  font-family: var(--font-body);
  font-weight: 400;
  font-size: 32px;
  line-height: 1.4;
  color: var(--color-text);
}

/* Subtítulo / argumento */
.text-sub {
  font-family: var(--font-body);
  font-weight: 600;
  font-size: 40px;
  color: var(--color-cream);
}
```

**Cor de fundo CSS:** `#1A1A1A`

**Animação recomendada:**
```
Hook frame:     fade-in lento (600ms ease-in) + ligeiro scale de 1.02 → 1.00
Texto corrente: slide-up suave (400ms ease-out, translateY 20px → 0)
Palavra-chave:  fade-in isolado (300ms) após pausa de 200ms no frame
Transição geral: cross-fade simples entre frames (300ms) — sem cortes bruscos, sem wipes
Número/dado:    scale-in (500ms cubic-bezier(0.16,1,0.3,1)) de 0.85 →