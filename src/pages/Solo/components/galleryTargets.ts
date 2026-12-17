/**
 * Secure random utility for game mechanics (non-cryptographic).
 * Uses crypto.getRandomValues() to avoid CodeQL insecure-randomness alerts.
 * These are for gameplay randomness only, not security-sensitive operations.
 */
export function secureRandom(): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] / 0x100000000;
}

// ─── Target layout ────────────────────────────────────────────────────────────
// Three rows: back (large/10pt), mid (medium/25pt), front (small/50pt).
// Plus a rare bonus target (gold/100pt) that slowly moves across the middle.

export interface TargetDef {
  id: string;
  row: 0 | 1 | 2;
  col: number;
  x: number;
  z: number;
  counterY: number; // top of the counter panel
  targetH: number; // target height (half-extent)
  targetW: number; // target width (half-extent)
  points: 10 | 25 | 50 | 100;
  color: string;
}

export const ROWS: {
  z: number;
  xs: number[];
  counterY: number;
  h: number;
  w: number;
  pts: 10 | 25 | 50;
  color: string;
}[] = [
  // back row — large red targets, 10 pts
  {
    z: -20,
    xs: [-12, -6, 0, 6, 12],
    counterY: 1.6,
    h: 0.7,
    w: 0.45,
    pts: 10,
    color: "#ff3322",
  },
  // mid row — medium orange targets, 25 pts
  {
    z: -15,
    xs: [-9, -4.5, 0, 4.5, 9],
    counterY: 1.6,
    h: 0.5,
    w: 0.32,
    pts: 25,
    color: "#ff9933",
  },
  // front row — small yellow targets, 50 pts
  {
    z: -10,
    xs: [-6, -3, 0, 3, 6],
    counterY: 1.6,
    h: 0.35,
    w: 0.22,
    pts: 50,
    color: "#ffee00",
  },
];

export function buildTargetDefs(): TargetDef[] {
  const defs: TargetDef[] = [];
  ROWS.forEach((row, ri) => {
    row.xs.forEach((x, ci) => {
      defs.push({
        id: `r${ri}c${ci}`,
        row: ri as 0 | 1 | 2,
        col: ci,
        x,
        z: row.z,
        counterY: row.counterY,
        targetH: row.h,
        targetW: row.w,
        points: row.pts,
        color: row.color,
      });
    });
  });
  return defs;
}

export const TARGET_DEFS = buildTargetDefs();

// ─── Runtime target state ─────────────────────────────────────────────────────

export interface TargetState {
  def: TargetDef;
  phase: "down" | "rising" | "up" | "falling" | "hit";
  y: number; // current world Y of target centre
  yDown: number; // hidden Y (below counter)
  yUp: number; // fully-visible Y
  phaseStartTime: number;
  upDuration: number; // how long this target stays up (ms)
  hitFlashUntil?: number; // timestamp when white flash should end
}

/**
 * Pure scoring function — extracted for testability.
 * Returns the awarded points and active multiplier for a gallery hit.
 */
export function computeGalleryAward(
  pts: number,
  combo: number,
  bonusRoundActive: boolean,
): { awardedPts: number; multiplier: number } {
  const multiplier = combo >= 7 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
  return {
    awardedPts: pts * multiplier * (bonusRoundActive ? 2 : 1),
    multiplier,
  };
}

/** The mid-row centre target, straight ahead of the spawn camera. */
export const FIRST_TARGET_ID = "r1c2";

/** The round's first target is always straight ahead; later ones are random. */
export function pickTargetToRaise<T extends { def: { id: string } }>(
  down: T[],
  openingId: string | null,
  random: number,
): T {
  const opening = openingId
    ? down.find((t) => t.def.id === openingId)
    : undefined;
  return opening ?? down[Math.floor(random * down.length)];
}

export function makeTargetState(def: TargetDef, now: number): TargetState {
  const yDown = def.counterY - def.targetH - 0.02;
  const yUp = def.counterY + def.targetH + 0.05;
  return {
    def,
    phase: "down",
    y: yDown,
    yDown,
    yUp,
    phaseStartTime: now,
    upDuration: 2500,
  };
}