// Original colours chosen for this app. Outline colour is the brand ink used for every stroke.
export const OUTLINE = '#1d1a4a';

export type HairColor =
  | 'black'
  | 'dark_brown'
  | 'brown'
  | 'auburn'
  | 'blonde'
  | 'grey'
  | 'white'
  | 'dyed_blue'
  | 'dyed_pink';

export const HAIR_COLORS: readonly HairColor[] = [
  'black',
  'dark_brown',
  'brown',
  'auburn',
  'blonde',
  'grey',
  'white',
  'dyed_blue',
  'dyed_pink',
];

export const HAIR_HEX: Record<HairColor, string> = {
  black: '#23233a',
  dark_brown: '#4a2c1c',
  brown: '#7a4a2a',
  auburn: '#a2461f',
  blonde: '#e6bd52',
  grey: '#a3a9b5',
  white: '#eef0f6',
  dyed_blue: '#3f78e8',
  dyed_pink: '#ec78ae',
};

export const HAIR_LABEL: Record<HairColor, string> = {
  black: 'Black',
  dark_brown: 'Dark brown',
  brown: 'Brown',
  auburn: 'Auburn',
  blonde: 'Blonde',
  grey: 'Grey',
  white: 'White',
  dyed_blue: 'Blue (dyed)',
  dyed_pink: 'Pink (dyed)',
};

export type SkinTone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

// Index 0 is tone 1 (lightest) up to tone 8 (deepest).
export const SKIN_HEX: readonly string[] = [
  '#fbe3d2',
  '#f6d1b5',
  '#eebb95',
  '#dea277',
  '#c78859',
  '#a56a42',
  '#7d4c2f',
  '#58341f',
];

export function skinHex(tone: SkinTone): string {
  return SKIN_HEX[tone - 1] as string;
}

// Mixes a hex colour toward black by `amount` (0..1) for shading.
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((n >> shift) & 255) * (1 - amount))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export const OUTFIT_COLORS = {
  tee: { main: '#2fa39a', trim: '#23807a' },
  hoodie: { main: '#6a5bd6', trim: '#5143b0' },
  gi: { main: '#f4f1e8', trim: '#d6d1c2' },
  jacket: { main: '#d9553f', trim: '#b03f2c' },
  armor: { main: '#8e99b4', trim: '#e6bd52' },
  cape: { main: '#2fa39a', trim: '#23807a' },
} as const;

export const CAPE_COLOR = '#c2334d';
export const PANTS = '#2e3470';
export const SHOES = '#1d1a4a';
