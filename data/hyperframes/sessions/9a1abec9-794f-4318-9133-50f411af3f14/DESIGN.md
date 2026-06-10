# DESIGN.md — DOORS

## Paleta de Cores
- **Primária:** `#1A1A1A` — fundo principal; transmite peso, seriedade e contraste máximo
- **Secundária:** `#C8A96E` — dourado arenoso; acentos, highlights, CTA; evoca materiais nobres (pedra, madeira, latão) sem ostentação
- **Fundo alternativo:** `#F4F1EC` — off-white quente; slides de respiro, texto longo, contexto
- **Texto principal:** `#FFFFFF` — sobre fundo escuro; leitura clara em mobile
- **Texto secundário:** `#A8A8A8` — legendas, créditos, metadados; hierarquia sem ruído
- **Alerta/Tensão:** `#D94F3D` — uso pontual e cirúrgico; momentos de problema ("40 mil euros", "enganado", "obra a atrasar")

---

## Tipografia

- **Título / Hook:** `Neue Haas Grotesk Display` ou fallback `Inter`, peso `800`, tamanho sugerido `72–96px` — sem serifas, máxima legibilidade em 3 segundos
- **Corpo / Narração overlay:** `Inter`, peso `400–500`, tamanho `32–40px` — neutro, moderno, português europeu sem afetação
- **Destaque / Overlay de impacto:** `Inter`, peso `700`, `UPPERCASE`, letter-spacing `0.08em` — palavras-chave isoladas como `VERIFICADOS`, `PROTEGIDO`, `DOORS`
- **Números e dados:** `Inter`, peso `800`, tamanho `96–128px` — `€40.000` ocupa frame; o número é o visual

---

## Identidade Visual

- **Estilo geral:** Editorial seco e urbano — sem gradientes decorativos, sem stock photography de sorrisos, sem motion gratuito. Cada frame tem uma razão de existir.
- **Mood:** `sóbrio`, `direto`, `confiável`, `material`
- **Referência visual:** (1) **Dieter Rams / Braun aesthetics** transposto para vídeo — lógica de "menos, mas melhor"; tipografia como elemento principal, espaço negativo intencional. (2) **Vídeos editoriais do Financial Times ou The Economist em social** — frames com uma ideia por vez, texto a aparecer em corte limpo, sem efeitos de câmara desnecessários; a sobriedade é o argumento.

---

## Padrões Extraídos das Referências

> ⚠️ Nenhuma referência de vídeo foi selecionada para este projeto. Os padrões abaixo são derivados do tom de voz, público-alvo e posicionamento da marca — não de análise direta de footage.

- **Ritmo de cortes:** Cortes lentos no hook (deixar a frase respirar — 2 a 3 segundos por ideia), acelerando progressivamente na secção de problema/solução; nunca corte antes de o espectador absorver o número ou a afirmação
- **Estilo de hook:** Afirmação declarativa sem setup — o espectador é atirado para o meio do problema; sem pergunta retórica, sem "já alguma vez…?"; frase A (`"Pagas quarenta mil euros. E não sabes nada sobre quem contrataste."`) funciona porque combina montante concreto com vazio de informação — duas coisas que o target sente simultaneamente
- **Uso de texto/overlay:** Uma ideia por frame; nunca mais de 6 a 8 palavras visíveis em simultâneo; palavras-chave entram em corte (cut-on), não em fade; a palavra de tensão (`enganado`, `atrasou`, `explodiu`) aparece sozinha no centro do frame, em branco sobre `#1A1A1A`, durante 1 segundo exato
- **Cor dominante nos vídeos de referência:** Não aplicável (sem referências carregadas) — por posicionamento, a cor dominante recomendada é `#1A1A1A` com acentos `#C8A96E`; evitar azuis corporativos e verdes fintech que saturaram a categoria

---

## Notas para Composição HTML

- **Resolução alvo:** `1080 × 1920px` (portrait — Instagram Reels, TikTok, YouTube Shorts)
- **Safe zone de texto:** margem mínima de `80px` em todos os lados; zona crítica de UI (thumbs, botões) nos primeiros e últimos `250px` verticais — manter limpa
- **Font stack CSS sugerido:**
```css
font-family: 'Inter', 'Neue Haas Grotesk Display', 'Helvetica Neue', Arial, sans-serif;
```
- **Cor de fundo CSS:**
```css
background-color: #1A1A1A;
```
- **Variáveis CSS recomendadas:**
```css
:root {
  --doors-black:     #1A1A1A;
  --doors-gold:      #C8A96E;
  --doors-offwhite:  #F4F1EC;
  --doors-white:     #FFFFFF;
  --doors-muted:     #A8A8A8;
  --doors-alert:     #D94F3D;
}
```
- **Animação recomendada:** `cut` seco como padrão — sem eases decorativos; quando há movimento, usar `scale` subtil (`1.00 → 1.03`) em 800ms `ease-out` para simular respiro de câmara; entrada de texto em `opacity: 0 → 1` em `120ms linear` (simula corte, não fade); **nunca** usar `bounce` ou `elastic` — contradiz o tom
- **Hierarquia de z-index para overlay de texto:**
```css
.background-video  { z-index: 0; }
.color-overlay     { z-index: 1; opacity: 0.72; background: #1A1A1A; }
.text-primary      { z-index: 2; }
.text-accent       { z-index: 3; color: #C8A96E; }
```

---

*Versão 1.0 — gerado para o vídeo "Do Zero" — DOORS, Norte de Portugal*