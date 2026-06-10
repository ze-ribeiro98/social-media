# DESIGN.md — DOORS

## Paleta de Cores
- **Primária:** `#1A1A2E` — fundo base de cenas interiores, overlays escuros, blocos de texto de alto contraste
- **Secundária:** `#C8A96E` — dourado quente; acentos, sublinhados, molduras, números em destaque (ex: "40.000€")
- **Fundo:** `#F5F0E8` — creme off-white; slides de contexto, cards informativos, fundo de texto longo
- **Texto principal:** `#1A1A2E` — sobre fundos claros
- **Texto inverso:** `#F5F0E8` — sobre fundos escuros
- **Alerta/tensão:** `#C0392B` — usado com parcimónia; só para dados de problema (ex: "63% das obras atrasam")

---

## Tipografia
- **Título / Hook:** `Syne`, Bold 700–800, 56–72px — geométrica, contemporânea, autoridade sem arrogância; letras espaçadas para legibilidade em mobile
- **Corpo / Narração:** `Inter`, Regular 400, 28–34px — neutra, limpa, não distrai do conteúdo
- **Destaque / Overlay:** `Syne`, ExtraBold 800, uppercase, tracking `0.08em` — números, estatísticas, palavras âncora ("OBRA", "CONTRATO", "DOORS")
- **Legenda / Crédito:** `Inter`, Light 300, 20px, opacidade 70%

---

## Identidade Visual
- **Estilo geral:** Editorial austero com calor humano controlado — o visual não grita, mas prende. Pensa numa revista de arquitetura portuguesa a fazer conteúdo social: rigor, espaço em branco, tipografia como elemento de design.
- **Mood:** Confiança, contenção, seriedade próxima, urbano-doméstico

- **Referência visual:**
  - *Kinfolk Magazine* (estética) — fotografia natural com luz difusa, composições com respiro, sem saturação excessiva; transmite que quem faz isto tem gosto e não precisa de provar nada
  - *Linear / Stripe* (motion de produto) — texto que entra com propósito, transições limpas de slide, dados apresentados como argumento, não como decoração

---

## Padrões Extraídos das Referências

- **Ritmo de cortes:** Todos os três vídeos de referência estabelecem o hook nos primeiros 2–3 segundos com um único corte forte, sem introdução. O ritmo depois oscila entre momentos rápidos (2–3 seg/cena) e pausas deliberadas que deixam o espectador processar. Para DOORS: aplicar o mesmo — o opener "Pagas quarenta mil euros." merece 1,5 segundos em silêncio antes do próximo corte.

- **Estilo de hook:** Os três hooks funcionam por dissonância cognitiva imediata — algo não bate certo (mesa de escritório + LED, casamento entre desconhecidos, avó de 82 anos). Para DOORS: a dissonância é "dinheiro concreto + ignorância total" — o número (40.000€) faz o trabalho do LED. O texto em overlay deve aparecer *antes* da voz, não simultâneo.

- **Uso de texto/overlay:** Texto curto, posicionado no terço superior ou inferior do frame (nunca ao centro — deixar espaço para o rosto/ação). Máximo 6–7 palavras por overlay. Palavra-chave destacada em cor diferente do resto da frase. Nunca caixa de texto com fundo opaco — ou texto directo sobre imagem com sombra, ou fundo com blur leve.

- **Cor dominante nos vídeos de referência:** Neutros quentes (bege, branco, madeira) com um acento de cor saturada isolado — no @nudeproject é o castanho da fachada + pele; no @kinso é o LED colorido num espaço cinzento; no @ddennishan é o branco do vestido num ambiente escuro. Padrão: fundo contido, um elemento de cor que ancora o olho. Para DOORS: o dourado `#C8A96E` é esse elemento.

---

## Notas para Composição HTML

- **Resolução alvo:** `1080 × 1920px` (portrait — Instagram Reels / TikTok)
- **Safe zone de texto:** margem de `80px` em todos os lados; zona crítica entre `240px` e `1680px` de altura (evitar sobreposição com UI das plataformas)

**Font stack CSS sugerido:**
```css
/* Import */
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&family=Inter:wght@300;400;600&display=swap');

/* Variáveis */
:root {
  --font-display: 'Syne', sans-serif;
  --font-body:    'Inter', sans-serif;

  --color-bg:        #F5F0E8;
  --color-bg-dark:   #1A1A2E;
  --color-accent:    #C8A96E;
  --color-text:      #1A1A2E;
  --color-text-inv:  #F5F0E8;
  --color-alert:     #C0392B;
}

/* Título / Hook */
.hook {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 68px;
  line-height: 1.05;
  letter-spacing: 0.01em;
  color: var(--color-text-inv);
  text-transform: uppercase;
}

/* Palavra âncora em destaque */
.hook .accent {
  color: var(--color-accent);
}

/* Overlay de dados */
.stat {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 112px;
  color: var(--color-accent);
  line-height: 1;
}

/* Corpo / narração em card */
.body-text {
  font-family: var(--font-body);
  font-weight: 400;
  font-size: 30px;
  line-height: 1.55;
  color: var(--color-text);
}
```

- **Cor de fundo CSS:** `background-color: #1A1A2E;` para cenas de problema/tensão; `background-color: #F5F0E8;` para cenas de solução/produto
- **Animação recomendada:**
  - Hook de abertura → **scale** (1.04 → 1.00, 600ms, ease-out) — dá peso sem ser agressivo
  - Entrada de texto overlay → **fade + slide-up** (opacity 0→1, translateY 12px→0, 400ms, ease-out)
  - Transição entre cenas → **cut limpo** ou **fade to black** (180ms) — sem wipes, sem zooms de plataforma
  - Números/estatísticas → **counter animation** (0 → valor final, 800ms) apenas se o dado for o centro da cena; caso contrário, entrada directa