// Exported from Figma: local text styles (Inter and IBM Plex Mono).
export const fontFamily = {
  sans: 'Inter',
  mono: 'IBM Plex Mono',
} as const;

export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;

type TextStyle = {
  fontFamily: string;
  fontWeight: (typeof fontWeight)[keyof typeof fontWeight];
  fontSize: number;
  lineHeight: number;
  /** In pixels (Figma stores a percentage of the font size). */
  letterSpacing: number;
};

const ls = (size: number, pct: number) => Math.round(size * pct) / 100;

export const textStyles = {
  display: {
    fontFamily: 'Inter',
    fontWeight: '700',
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: ls(40, -1),
  },
  heading1: {
    fontFamily: 'Inter',
    fontWeight: '700',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: ls(32, -0.5),
  },
  heading2: {
    fontFamily: 'Inter',
    fontWeight: '600',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: ls(24, -0.25),
  },
  heading3: {
    fontFamily: 'Inter',
    fontWeight: '600',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0,
  },
  heading4: {
    fontFamily: 'Inter',
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyLarge: {
    fontFamily: 'Inter',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  body: { fontFamily: 'Inter', fontWeight: '400', fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  small: { fontFamily: 'Inter', fontWeight: '400', fontSize: 12, lineHeight: 16, letterSpacing: 0 },
  caption: {
    fontFamily: 'Inter',
    fontWeight: '500',
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: ls(11, 2),
  },
  figureLarge: {
    fontFamily: 'IBM Plex Mono',
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0,
  },
  figure: {
    fontFamily: 'IBM Plex Mono',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  identifier: {
    fontFamily: 'IBM Plex Mono',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
} as const satisfies Record<string, TextStyle>;

export type TextStyleName = keyof typeof textStyles;
