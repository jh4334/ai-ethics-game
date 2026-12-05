import { COLS, ROWS, type OriginalPick, type View } from "./data";
import { cellKey } from "./evaluate";

/**
 * 1장 결과를 QR에 담을 짧은 문자열로 바꾼다. 학생 이름이나 개인정보는 넣지 않고,
 * 짝 번호와 선택 결과만 담는다.
 * 형식: HARU1.<짝>.<표식남김 0|1>.<돌아감>.<바로>.<노출>.<s|b>.<시험횟수>.<문장 0|1>.<게시판 마스크>.<책상 마스크>
 */
export type Ch1Result = {
  team: number;
  markKept: boolean;
  returned: number;
  direct: number;
  leaks: number;
  original: OriginalPick;
  tests: number;
  sentencesOk: boolean;
  board: number[]; // 열마다 가린 행 비트(6행)
  desk: number[];
};

const ALPHA = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const PREFIX = "HARU1";

export function maskOf(hidden: Record<View, ReadonlySet<string>>, v: View): number[] {
  return COLS.map((c) =>
    ROWS.reduce((bits, r, i) => (hidden[v].has(cellKey(r.id, c.k)) ? bits | (1 << i) : bits), 0),
  );
}

export function encodeResult(r: Ch1Result): string {
  const m = (a: number[]) => a.map((n) => ALPHA[n & 63]).join("");
  return [
    PREFIX,
    r.team,
    r.markKept ? 1 : 0,
    r.returned,
    r.direct,
    r.leaks,
    r.original === "box" ? "b" : "s",
    r.tests,
    r.sentencesOk ? 1 : 0,
    m(r.board),
    m(r.desk),
  ].join(".");
}

export function decodeResult(code: string): Ch1Result | null {
  const p = code.trim().split(".");
  const g = (i: number) => p[i] ?? "";
  if (p.length !== 11 || g(0) !== PREFIX) return null;
  const num = (s: string) => (/^\d{1,3}$/.test(s) ? Number(s) : NaN);
  const mask = (s: string) => {
    if (s.length !== COLS.length) return null;
    const out = [...s].map((ch) => ALPHA.indexOf(ch));
    return out.some((n) => n < 0) ? null : out;
  };
  const team = num(g(1));
  const returned = num(g(3));
  const direct = num(g(4));
  const leaks = num(g(5));
  const tests = num(g(7));
  const board = mask(g(9));
  const desk = mask(g(10));
  if ([team, returned, direct, leaks, tests].some(Number.isNaN) || !board || !desk) return null;
  if (!["0", "1"].includes(g(2)) || !["s", "b"].includes(g(6)) || !["0", "1"].includes(g(8)))
    return null;
  return {
    team,
    markKept: g(2) === "1",
    returned,
    direct,
    leaks,
    original: g(6) === "b" ? "box" : "shred",
    tests,
    sentencesOk: g(8) === "1",
    board,
    desk,
  };
}

/** 열마다 값이 있는 칸 중 가린 비율(0~1) */
export function hiddenRatio(mask: number[]): number[] {
  return COLS.map((c, ci) => {
    const withValue = ROWS.map((r, i) => (r[c.k] ? i : -1)).filter((i) => i >= 0);
    if (!withValue.length) return 0;
    return withValue.filter((i) => (mask[ci] ?? 0) & (1 << i)).length / withValue.length;
  });
}
