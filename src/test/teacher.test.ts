import { describe, expect, it } from "vitest";

import { HARU_ENDINGS, WEEKS } from "@/haru/raise/data";
import { aiEnding, choose, flagsFromChoices, haruEnding, newGame } from "@/haru/raise/engine";
import { SAMPLE_RESULTS } from "@/haru/raise/sample";

describe("교사 화면 예시 데이터", () => {
  it("예시 결말이 게임 규칙으로 다시 계산한 결말과 모두 같다", () => {
    for (const r of SAMPLE_RESULTS) {
      expect(haruEnding(flagsFromChoices(r.choices)).id, `${r.team}번 짝 하루`).toBe(r.haru);
      expect(aiEnding(r.stats).id, `${r.team}번 짝 도트`).toBe(r.ai);
    }
  });

  it("예시가 하루의 결말 4종을 모두 보여 준다", () => {
    expect(new Set(SAMPLE_RESULTS.map((r) => r.haru)).size).toBe(HARU_ENDINGS.length);
  });

  it("짝 번호가 겹치지 않는다", () => {
    const teams = SAMPLE_RESULTS.map((r) => r.team);
    expect(new Set(teams).size).toBe(teams.length);
  });
});

describe("선택 문자열 → 플래그", () => {
  it("실제로 게임을 진행해 남은 플래그와 같다", () => {
    let g = newGame();
    // 잠김이 없는 선택만 골라 6주를 진행한다
    const picks = ["b", "b", "c", "c", "a", "b"] as const;
    for (const p of picks) g = choose(g, p);
    expect(g.choices.join("")).toBe(picks.join(""));
    expect(flagsFromChoices(g.choices.join(""))).toEqual(g.flags);
  });

  it("모든 주차의 선택지 문자는 a·b·c다", () => {
    for (const w of WEEKS) expect(w.choices.map((c) => c.id)).toEqual(["a", "b", "c"]);
  });
});

describe("하루 결말 짧은 이름", () => {
  it("교사 화면에서 서로 구분되도록 모두 다르다", () => {
    const shorts = HARU_ENDINGS.map((e) => e.short);
    expect(new Set(shorts).size).toBe(shorts.length);
  });
});
