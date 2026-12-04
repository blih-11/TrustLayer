// Exported from Figma: effect styles "Elevation/1–3" and the mobile home cards.
export type Shadow = { color: string; opacity: number; x: number; y: number; blur: number };

export const shadows = {
  card: { color: '#101c35', opacity: 0.08, x: 0, y: 1, blur: 2 },
  dropdown: { color: '#101c35', opacity: 0.1, x: 0, y: 4, blur: 12 },
  modal: { color: '#101c35', opacity: 0.16, x: 0, y: 12, blur: 32 },
  /** Soft card shadow used on the mobile home screens */
  mobileCard: { color: '#0a1226', opacity: 0.07, x: 0, y: 8, blur: 24 },
  /** Gradient hero card on the mobile home screens */
  hero: { color: '#0a1226', opacity: 0.2, x: 0, y: 16, blur: 36 },
} as const satisfies Record<string, Shadow>;

/** Gradient on the hero cards of both home screens (top-left → bottom-right). */
export const gradients = {
  hero: {
    colors: ['#13b8a6', '#0b7a6d', '#08463f'],
    locations: [0, 0.55, 1],
    angle: 130,
  },
} as const;
