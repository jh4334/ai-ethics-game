import {
  ACTIVITIES,
  AI_ENDINGS,
  HARU_ENDINGS,
  START,
  START_ENERGY,
  STATS,
  WEEKS,
  type Activity,
  type AiEnding,
  type Choice,
  type HaruEnding,
  type Stats,
} from "./data";

export type GameState = {
  week: number; // 1~6
  stats: Stats;
  energy: number;
  flags: string[];
  choices: Choice["id"][]; // 주차별 선택
  history: { week: number; picks: string[]; before: Stats; after: Stats }[];
  /** 1주차 대면에서 남은 것: 민서의 마음, 고른 말의 길, 찾은 단서 */
  duel?: { heart: number; path: string[]; clues: string[] };
  /** 2주차에 찾아온 일과 그때 고른 말 */
  visit?: { id: string; opt: string };
};

export const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function newGame(): GameState {
  return {
    week: 1,
    stats: { ...START },
    energy: START_ENERGY,
    flags: [],
    choices: [],
    history: [],
  };
}

export function addStats(stats: Stats, delta: Partial<Stats>, scale = 1): Stats {
  const out = { ...stats };
  for (const s of STATS) out[s.k] = clamp(out[s.k] + (delta[s.k] ?? 0) * scale);
  return out;
}

export type Outcome = "great" | "normal" | "tired";
export type ActivityLog = {
  activity: Activity;
  tired: boolean;
  outcome: Outcome;
  delta: Partial<Stats>;
};

/**
 * 이번 주 일정 실행(프린세스메이커식).
 * - 기운이 20 미만이면 '지침': 배운 것이 반만 남고 친구신뢰가 3 깎인다.
 * - 기운이 넉넉할수록 '대성공'(1.5배) 확률이 오른다: 기운 60 이상 25%, 그 밖 10%.
 * rng는 테스트에서 고정값을 넣을 수 있게 받는다(0.5면 늘 보통).
 */
export function runWeek(
  state: GameState,
  picks: string[],
  rng: () => number = Math.random,
): { state: GameState; log: ActivityLog[] } {
  let { stats, energy } = state;
  const before = stats;
  const log: ActivityLog[] = [];
  for (const id of picks) {
    const a = ACTIVITIES.find((x) => x.id === id);
    if (!a) continue;
    const tired = a.energy < 0 && energy < 20;
    const greatChance = a.energy < 0 ? (energy >= 60 ? 0.25 : 0.1) : 0;
    const outcome: Outcome = tired ? "tired" : rng() < greatChance ? "great" : "normal";
    const delta: Partial<Stats> =
      outcome === "tired"
        ? { ...halve(a.gain), trust: (a.gain.trust ?? 0) / 2 - 3 }
        : outcome === "great"
          ? scaleUp(a.gain)
          : a.gain;
    stats = addStats(stats, delta);
    energy = clamp(energy + a.energy);
    log.push({ activity: a, tired, outcome, delta });
  }
  return {
    state: {
      ...state,
      stats,
      energy,
      history: [...state.history, { week: state.week, picks, before, after: stats }],
    },
    log,
  };
}

/** 대성공: 오르는 능력치만 1.5배(내려가는 쪽은 그대로) */
function scaleUp(g: Partial<Stats>): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const s of STATS) {
    const v = g[s.k];
    if (v !== undefined) out[s.k] = v > 0 ? Math.round(v * 1.5) : v;
  }
  return out;
}

function halve(g: Partial<Stats>): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const s of STATS) if (g[s.k] !== undefined) out[s.k] = (g[s.k] ?? 0) / 2;
  return out;
}

/** 주차별 선택 문자열("abcabc")에서 게임이 남기는 플래그를 다시 만든다. 교사 화면·예시 검산용. */
export function flagsFromChoices(choices: string): string[] {
  const flags: string[] = [];
  WEEKS.forEach((w, i) => {
    const c = w.choices.find((x) => x.id === choices[i]);
    if (c?.flag) flags.push(c.flag);
  });
  return flags;
}

export function isLocked(choice: Choice, stats: Stats): boolean {
  return (choice.need ?? []).some((n) => stats[n.k] < n.min);
}

/** opened: 능력치 대신 찾은 단서로 이미 열린 선택지일 때 true */
export function choose(state: GameState, choiceId: Choice["id"], opened = false): GameState {
  const week = WEEKS[state.week - 1];
  const c = week?.choices.find((x) => x.id === choiceId);
  if (!week || !c) return state;
  if (!opened && isLocked(c, state.stats)) return state;
  return {
    ...state,
    stats: addStats(state.stats, c.delta),
    flags: c.flag ? [...state.flags, c.flag] : state.flags,
    choices: [...state.choices, c.id],
    week: state.week + 1,
    energy: clamp(state.energy + 10), // 주말 회복
  };
}

export function aiEnding(s: Stats): AiEnding {
  const pick = (id: string) => AI_ENDINGS.find((e) => e.id === id)!;
  if (s.fair < 30) return pick("scale");
  if (s.privacy < 30 && s.smart >= 60) return pick("tower");
  if (s.honest < 30) return pick("liar");
  if (STATS.every((x) => s[x.k] >= 50)) return pick("librarian");
  if (s.smart < 40) return pick("clumsy");
  return pick("growing");
}

export function haruEnding(flags: string[]): HaruEnding {
  const has = (f: string) => flags.includes(f);
  const pick = (id: string) => HARU_ENDINGS.find((e) => e.id === id)!;
  if (has("coverup") || (has("ignored") && has("nocredit"))) return pick("left");
  if (has("publish")) return pick("spotlight");
  if ((has("haruKey") || has("together")) && (has("appeal") || has("human"))) return pick("home");
  return pick("blank");
}

/** 도트의 표정: 기운과 친구신뢰로 정한다 */
export function mood(stats: Stats, energy: number): "happy" | "calm" | "tired" | "worried" {
  if (energy < 20) return "tired";
  if (stats.trust < 25) return "worried";
  if (stats.trust >= 55 || stats.honest >= 55) return "happy";
  return "calm";
}
