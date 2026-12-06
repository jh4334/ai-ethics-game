import { REASON_IDS, REASONS, type Choice, type ReasonId } from "./story";

export type Counts = Record<ReasonId, number>;
export interface Tally {
  before: Counts;
  after: Counts;
}
export const TALLY_KEY = "blink-village-ch1-tally";

const zero = () => Object.fromEntries(REASON_IDS.map((r) => [r, 0])) as Counts;
export const emptyTally = (): Tally => ({ before: zero(), after: zero() });

export const sideTotal = (c: Counts, side: Choice) =>
  REASON_IDS.reduce((n, r) => n + (REASONS[r].side === side ? c[r] : 0), 0);

export const add = (t: Tally, round: keyof Tally, r: ReasonId, d: number): Tally => ({
  ...t,
  [round]: { ...t[round], [r]: Math.max(0, t[round][r] + d) },
});

export function parseTally(raw: string | null): Tally {
  try {
    const t = JSON.parse(raw ?? "") as Tally;
    const ok = (c: Counts) => REASON_IDS.every((r) => Number.isInteger(c[r]) && c[r] >= 0);
    return ok(t.before) && ok(t.after) ? t : emptyTally();
  } catch {
    return emptyTally();
  }
}
