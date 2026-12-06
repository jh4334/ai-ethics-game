import { describe, expect, it } from "vitest";

import { decodeRaise, encodeRaise } from "@/haru/raise/code";
import { AI_ENDINGS, HARU_ENDINGS, WEEKS, type Choice } from "@/haru/raise/data";
import { aiEnding, choose, haruEnding, newGame, type GameState } from "@/haru/raise/engine";

const IDS: Choice["id"][] = ["a", "b", "c"];
const play = (ids: string) => [...ids].reduce((g, id) => choose(g, id as Choice["id"]), newGame());

/** 6주 동안 고를 수 있는 모든 길(3의 6제곱 = 729가지) */
const ALL: GameState[] = WEEKS.reduce<GameState[]>(
  (gs) => gs.flatMap((g) => IDS.map((id) => choose(g, id))),
  [newGame()],
);

describe("선택만으로 갈라지는 이야기", () => {
  it("6주를 마치면 선택 6개가 남고, 모든 길이 끝까지 이어진다", () => {
    expect(ALL).toHaveLength(729);
    for (const g of ALL) expect(g.choices).toHaveLength(6);
  });

  it("도트의 결말과 하루의 결말이 모두 어떤 길로든 닿을 수 있다", () => {
    const count = (f: (g: GameState) => string) =>
      ALL.reduce<Record<string, number>>((m, g) => ({ ...m, [f(g)]: (m[f(g)] ?? 0) + 1 }), {});
    const ai = count((g) => aiEnding(g.stats).id);
    const haru = count((g) => haruEnding(g.flags).id);
    expect(Object.keys(ai).sort(), JSON.stringify(ai)).toEqual(AI_ENDINGS.map((e) => e.id).sort());
    expect(Object.keys(haru).sort()).toEqual(HARU_ENDINGS.map((e) => e.id).sort());
    // 한 결말이 절반을 넘게 차지하지 않는다
    expect(Math.max(...Object.values(ai)), JSON.stringify(ai)).toBeLessThan(365);
  });

  it("사람을 먼저 살핀 길은 '모두의 사서 AI'와 '이름이 돌아왔다'에 닿는다", () => {
    const g = play("aaabcc");
    expect(aiEnding(g.stats).id).toBe("librarian");
    expect(haruEnding(g.flags).id).toBe("home");
  });

  it("빠르게만 넘기고 덮은 길에서는 하루가 학교를 옮긴다", () => {
    const g = play("bbbcba");
    expect(["tower", "scale", "liar"]).toContain(aiEnding(g.stats).id);
    expect(haruEnding(g.flags).id).toBe("left");
  });
});

describe("결과 QR 코드", () => {
  it("인코딩한 결과를 그대로 되돌린다", () => {
    const r = {
      team: 9,
      ai: "clumsy",
      haru: "home",
      choices: "abcabc",
      stats: { smart: 35, fair: 100, privacy: 0, honest: 57, trust: 61 },
    };
    expect(decodeRaise(encodeRaise(r))).toEqual(r);
  });
  it("다른 형식은 받지 않는다", () => {
    expect(decodeRaise("HARU1.1.1.5.5.0.s.1.1.0000000.0000000")).toBeNull();
    expect(decodeRaise("HARU2.1.0.0.abcab.0000000000")).toBeNull();
    expect(decodeRaise("HARU2.1.9.0.abcabc.0000000000")).toBeNull();
  });
});
