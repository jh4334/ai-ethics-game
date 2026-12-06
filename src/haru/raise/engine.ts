import {
  AI_ENDINGS,
  HARU_ENDINGS,
  START,
  STATS,
  WEEKS,
  type AiEnding,
  type Choice,
  type HaruEnding,
  type Stats,
} from "./data";

export type GameState = {
  week: number; // 1~6
  stats: Stats;
  flags: string[];
  choices: Choice["id"][]; // 주차별 선택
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
    flags: [],
    choices: [],
  };
}

export function addStats(stats: Stats, delta: Partial<Stats>, scale = 1): Stats {
  const out = { ...stats };
  for (const s of STATS) out[s.k] = clamp(out[s.k] + (delta[s.k] ?? 0) * scale);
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

export function choose(state: GameState, choiceId: Choice["id"]): GameState {
  const week = WEEKS[state.week - 1];
  const c = week?.choices.find((x) => x.id === choiceId);
  if (!week || !c) return state;
  return {
    ...state,
    stats: addStats(state.stats, c.delta),
    flags: c.flag ? [...state.flags, c.flag] : state.flags,
    choices: [...state.choices, c.id],
    week: state.week + 1,
  };
}

/**
 * 도트의 결말. 모든 태도는 40에서 시작하고 고른 말로만 움직인다.
 * 가장 크게 무너진 쪽이 있으면 그 모습이 되고, 없으면 무엇을 지켰는지로 정한다.
 */
export function aiEnding(s: Stats): AiEnding {
  const pick = (id: string) => AI_ENDINGS.find((e) => e.id === id)!;
  const broken = (
    [
      ["scale", s.fair],
      ["tower", s.privacy],
      ["liar", s.honest],
    ] as const
  ).reduce((low, x) => (x[1] < low[1] ? x : low));
  if (broken[1] < 38) return pick(broken[0]);
  if (s.fair >= 46 && s.privacy >= 46 && s.honest >= 46) return pick("librarian");
  if (s.smart <= 40) return pick("clumsy");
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
