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

function add(stats: Stats, delta: Partial<Stats>, scale = 1): Stats {
  const out = { ...stats };
  for (const s of STATS) out[s.k] = clamp(out[s.k] + (delta[s.k] ?? 0) * scale);
  return out;
}

export type ActivityLog = { activity: Activity; tired: boolean; delta: Partial<Stats> };

/** 이번 주 일정 실행. 기운이 20 미만인 상태에서 하는 공부는 절반만 남고 친구신뢰가 조금 깎인다. */
export function runWeek(
  state: GameState,
  picks: string[],
): { state: GameState; log: ActivityLog[] } {
  let { stats, energy } = state;
  const before = stats;
  const log: ActivityLog[] = [];
  for (const id of picks) {
    const a = ACTIVITIES.find((x) => x.id === id);
    if (!a) continue;
    const tired = a.energy < 0 && energy < 20;
    const delta: Partial<Stats> = tired
      ? { ...halve(a.gain), trust: (a.gain.trust ?? 0) / 2 - 3 }
      : a.gain;
    stats = add(stats, delta);
    energy = clamp(energy + a.energy);
    log.push({ activity: a, tired, delta });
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

function halve(g: Partial<Stats>): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const s of STATS) if (g[s.k] !== undefined) out[s.k] = (g[s.k] ?? 0) / 2;
  return out;
}

export function isLocked(choice: Choice, stats: Stats): boolean {
  return (choice.need ?? []).some((n) => stats[n.k] < n.min);
}

export function choose(state: GameState, choiceId: Choice["id"]): GameState {
  const week = WEEKS[state.week - 1];
  const c = week?.choices.find((x) => x.id === choiceId);
  if (!week || !c) return state;
  if (isLocked(c, state.stats)) return state;
  return {
    ...state,
    stats: add(state.stats, c.delta),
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
