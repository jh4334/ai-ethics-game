import { AI_ENDINGS, HARU_ENDINGS, STATS, WEEKS, type Stats } from "./data";

/**
 * 학생 결과를 QR에 담는 짧은 문자열. 이름·개인정보 없이 짝 번호와 선택만 담는다.
 * 형식: HARU2.<짝>.<도트 엔딩 번호>.<하루 엔딩 번호>.<주차별 선택 abc…>.<능력치 5개, 각 2자리 36진수>
 */
export type RaiseResult = {
  team: number;
  ai: string;
  haru: string;
  choices: string; // "abcbaa"
  stats: Stats;
};

const PREFIX = "HARU2";

export function encodeRaise(r: RaiseResult): string {
  const ai = AI_ENDINGS.findIndex((e) => e.id === r.ai);
  const haru = HARU_ENDINGS.findIndex((e) => e.id === r.haru);
  const st = STATS.map((s) => r.stats[s.k].toString(36).padStart(2, "0")).join("");
  return [PREFIX, r.team, ai, haru, r.choices, st].join(".");
}

export function decodeRaise(code: string): RaiseResult | null {
  const p = code.trim().split(".");
  if (p.length !== 6 || p[0] !== PREFIX) return null;
  const [, sTeam = "", sAi = "", sHaru = "", choices = "", st = ""] = p;
  if (!/^\d{1,3}$/.test(sTeam) || !/^\d$/.test(sAi) || !/^\d$/.test(sHaru)) return null;
  const ai = AI_ENDINGS[Number(sAi)];
  const haru = HARU_ENDINGS[Number(sHaru)];
  if (!ai || !haru) return null;
  if (!new RegExp(`^[abc]{${WEEKS.length}}$`).test(choices)) return null;
  if (!/^[0-9a-z]{10}$/.test(st)) return null;
  const stats = {} as Stats;
  for (const [i, s] of STATS.entries()) {
    const v = parseInt(st.slice(i * 2, i * 2 + 2), 36);
    if (!(v >= 0 && v <= 100)) return null;
    stats[s.k] = v;
  }
  return { team: Number(sTeam), ai: ai.id, haru: haru.id, choices, stats };
}
