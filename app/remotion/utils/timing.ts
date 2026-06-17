// Stagger por número de elementos (frames a 30fps)
export const staggerDelay = (index: number, total: number): number => {
  if (total <= 3) return index * 3; // 100ms
  if (total <= 6) return index * 2; // 70ms
  return index * 1.5; // 50ms
};

// Para painéis múltiplos: 120-150ms → 4-5 frames a 30fps
export const PANEL_STAGGER_FRAMES = 4;

// Durações de referência (em frames a 30fps)
export const DURATIONS = {
  NOTIFICATION_CHIP_IN: 14, // 450ms
  NOTIFICATION_CHIP_OUT: 8, // 250ms
  WIDGET_CARD_IN: 18, // 600ms
  WIDGET_CARD_OUT: 11, // 350ms
  HERO_MODAL_IN: 24, // 800ms
  HERO_MODAL_OUT: 12, // 400ms
  TEXT_REVEAL_LINE: 12, // 400ms por linha
  TEXT_STAGGER_BETWEEN: 2, // 80ms entre linhas
  EXIT_CUBIC: 9, // 300ms
} as const;
