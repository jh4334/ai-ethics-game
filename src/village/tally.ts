import { REASON_IDS, REASONS, type ChapterNo, type Choice, type ReasonId } from "./story";

export type Counts = Record<ReasonId, number>;
export interface Tally {
  before: Counts;
  after: Counts;
}
/** 손들기로 센 숫자는 장마다 따로 둔다 */
export const tallyKey = (ch: ChapterNo) => `blink-village-ch${ch}-tally`;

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
    const t = JSON.parse(raw ?? "") as Partial<Tally>;
    // 장이 늘어 새로 생긴 까닭은 0으로 채운다
    const full: Tally = { before: { ...zero(), ...t.before }, after: { ...zero(), ...t.after } };
    const ok = (c: Counts) => REASON_IDS.every((r) => Number.isInteger(c[r]) && c[r] >= 0);
    return ok(full.before) && ok(full.after) ? full : emptyTally();
  } catch {
    return emptyTally();
  }
}
