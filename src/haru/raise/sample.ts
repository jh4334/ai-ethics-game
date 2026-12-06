import type { RaiseResult } from "./code";
import type { Stats } from "./data";
import { aiEnding, flagsFromChoices, haruEnding } from "./engine";

/**
 * 교사 화면 시연용 예시 짝. 결말은 손으로 적지 않고 게임 규칙으로 계산해,
 * 규칙이 바뀌어도 예시와 실제 게임이 어긋나지 않게 한다.
 */
const RAW: { team: number; choices: string; stats: Stats }[] = [
  {
    team: 1,
    choices: "aaabab",
    stats: { smart: 58, fair: 62, privacy: 66, honest: 60, trust: 71 },
  },
  {
    team: 2,
    choices: "bbbcba",
    stats: { smart: 88, fair: 33, privacy: 12, honest: 31, trust: 22 },
  },
  {
    team: 3,
    choices: "ccabcb",
    stats: { smart: 36, fair: 55, privacy: 61, honest: 58, trust: 60 },
  },
  {
    team: 4,
    choices: "bbccbb",
    stats: { smart: 70, fair: 18, privacy: 24, honest: 22, trust: 14 },
  },
  {
    team: 5,
    choices: "aacbbb",
    stats: { smart: 52, fair: 48, privacy: 51, honest: 47, trust: 49 },
  },
  {
    team: 6,
    choices: "cbaaca",
    stats: { smart: 66, fair: 38, privacy: 35, honest: 18, trust: 20 },
  },
];

export const SAMPLE_RESULTS: RaiseResult[] = RAW.map((r) => ({
  ...r,
  ai: aiEnding(r.stats).id,
  haru: haruEnding(flagsFromChoices(r.choices)).id,
}));
