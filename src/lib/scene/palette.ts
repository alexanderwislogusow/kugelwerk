import type { Family } from './geometry';

export interface Palette {
  table: number;
  plate: number;
  plateSlot: number;
  /** Raised rim around each place on a plate. */
  plateRim: number;
  ivory: number;
  groove: number;
  /** Line along the middle of a flat groove, so it reads as a half pipe. */
  grooveLight: number;
  /** Holes, sheets and other dark insides. */
  dark: number;
  lip: number;
  /** Body of a piece built from a model. */
  body: number;
  /** Light parts of a piece: a knob, a guard, a rail. */
  pale: number;
  /** Dark posts and axles inside a mechanism. */
  post: number;
  clip: number;
  stacker: number;
  /** Stackers and towers built from a model. */
  column: number;
  glass: number;
  rail: number;
  wall: number;
  balcony: number;
  marble: number;
  /** Outlines on piece edges, and how strongly they show. */
  edge: number;
  edgeOpacity: number;
}

export const COLOURS: Palette = {
  table: 0x8fc31f,
  plate: 0xd3d8ce,
  plateSlot: 0xd5dacf,
  plateRim: 0xe4e8df,
  ivory: 0xfcfcf9,
  groove: 0xdfe3de,
  grooveLight: 0xf1f3ef,
  dark: 0x3a4147,
  lip: 0xffffff,
  body: 0xfcfcf9,
  pale: 0xffffff,
  post: 0x59616a,
  clip: 0xb9c3c6,
  stacker: 0x8b959f,
  column: 0x8b959f,
  glass: 0xe9f3f6,
  rail: 0xdbe3ea,
  wall: 0xe3ecef,
  balcony: 0xe3ecef,
  marble: 0xe8572a,
  edge: 0x2b3330,
  edgeOpacity: 0.45
};

/**
 * For printing: a white page with pale plates, mid-tone pieces and dark
 * outlines, so little ink goes on the page and pieces still read in grayscale.
 */
export const LIGHT_COLOURS: Palette = {
  table: 0xffffff,
  plate: 0xf1f3f4,
  plateSlot: 0xe2e6e8,
  plateRim: 0xdde2e5,
  ivory: 0xe9e4d8,
  groove: 0x22272b,
  grooveLight: 0x22272b,
  dark: 0x22272b,
  lip: 0x4c555b,
  body: 0xc3c9cd,
  pale: 0xdfe4e7,
  post: 0x4c565e,
  clip: 0x4c565e,
  stacker: 0xaab4ba,
  column: 0xaab4ba,
  glass: 0x8fc0d6,
  rail: 0x56707f,
  wall: 0x6f7f88,
  balcony: 0x7a868c,
  marble: 0xe8572a,
  edge: 0x15191c,
  edgeOpacity: 0.9
};

/** The green of the real mechanisms and inserts. */
export const GREEN = 0x84dc2e;
export const FAMILY_COLOURS: Record<Family, number> = {
  start: GREEN,
  finish: GREEN,
  track: GREEN,
  tunnel: GREEN,
  switch: GREEN,
  mechanism: GREEN,
  skytrax: GREEN,
  holder: GREEN,
  stacker: 0x8b959f
};
export const STACKER_SMALL = 0x30363c;
export const PLATE_GREEN = 0xc3dd4a;

/** Pieces whose body is not white, as they are in the box. */
export function bodyColour(name: string): number | null {
  const kind = name.replace('Part:', '');
  if (kind === 'Stacker' || kind === 'Catcher') return 0x8b959f;
  if (kind.startsWith('LightStacker')) return 0xdfe7ea;
  if (kind === 'LightBase') return 0xe6ecef;
  if (kind.startsWith('Releaser')) return 0x646d75;
  if (/^(Straight(Small|Medium|Large)|Bernoulli|Slow|Narrow|DropHill|DropValley)$/.test(kind)) return 0xc3d0dc;
  if (kind === 'StackerSmall' || kind === 'KstHs5') return STACKER_SMALL;
  if (kind === 'KstHs20') return 0xd9dde0;
  if (kind.startsWith('StackerTower')) return 0x4b535c;
  if (/^(Connect|Sound|Controller)$/.test(kind)) return 0x4b535c;
  if (kind === 'StackerAngled') return GREEN;
  if (/^(Kst|Connector)/.test(kind)) return 0x80bd2c;
  return null;
}

/** Single surfaces that differ from the usual colour of their role. */
export function roleColour(name: string, role: string): number | null {
  const kind = name.replace('Part:', '');
  if (/^(Spiral|ThreeEntranceFunnel)$/.test(kind) && role === 'accent') return 0xfcfcf9;
  if (/BaseLayer$/.test(kind) && role === 'blue') return PLATE_GREEN;
  if (kind === 'MarbleGold' && role === 'steel') return 0xd9a21b;
  return null;
}

/** Further marbles after the first get these, in order. */
export const MARBLE_COLOURS = [0xdd2f28, 0x2878e0, 0x23994a, 0x8e98a1, 0xe0a92e];

export function css(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}
