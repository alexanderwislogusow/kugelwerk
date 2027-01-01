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
  plate: 0x2b3330,
  plateSlot: 0x212826,
  plateRim: 0x3f4945,
  ivory: 0xffffff,
  groove: 0x9aa39e,
  grooveLight: 0xc9d0cb,
  dark: 0x343b38,
  lip: 0xffffff,
  body: 0xffffff,
  pale: 0xffffff,
  post: 0x4a534f,
  clip: 0x7a837e,
  stacker: 0xd3d9d5,
  column: 0xb4bdb7,
  glass: 0xe2f2d8,
  rail: 0xf6f9f4,
  wall: 0xaab5ae,
  balcony: 0xb1bab4,
  marble: 0xe8572a,
  edge: 0x1c2421,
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

/** What moves is violet, apart from the start, the finish and the marbles' ways. */
export const FAMILY_COLOURS: Record<Family, number> = {
  start: 0xec5a24,
  finish: 0xf4b53a,
  track: 0x8e979c,
  tunnel: 0x6b7f8c,
  switch: 0x6246c6,
  mechanism: 0x8258e0,
  skytrax: 0x5fb3e3,
  holder: 0x9aa4a9,
  stacker: 0xe4ebee
};

/** Further marbles after the first get these, in order. */
export const MARBLE_COLOURS = [0xe8572a, 0xf0b33c, 0x3f9be0, 0xd65db1, 0xffffff];

export function css(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}
