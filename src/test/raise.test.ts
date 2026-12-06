import { describe, expect, it } from "vitest";

import { decodeRaise, encodeRaise } from "@/haru/raise/code";
import { WEEKS, type Choice } from "@/haru/raise/data";
import {
  aiEnding,
  choose,
  haruEnding,
  isLocked,
  newGame,
  runWeek,
  type GameState,
} from "@/haru/raise/engine";

/** 주차마다 일정과 '열려 있으면 고를 선택'을 받아 6주를 끝까지 돈다. */
function play(plan: string[][], prefer: Choice["id"][][]): GameState {
  let g = newGame();
  for (let w = 0; w < WEEKS.length; w++) {
    g = runWeek(g, plan[w % plan.length] ?? [], () => 0.5).state;
    const week = WEEKS[w]!;
    const order = prefer[w] ?? ["a", "b", "c"];
    const pick = order.find((id) => {
      const c = week.choices.find((x) => x.id === id);
      return c && !isLocked(c, g.stats);
    });
    g = choose(g, pick ?? "b");
  }
  return g;
}

describe("도트 키우기 규칙", () => {
  it("6주를 마치면 선택 6개가 남는다", () => {
    const g = play([["study", "listen", "rest"]], []);
    expect(g.week).toBe(7);
    expect(g.choices).toHaveLength(6);
  });

  it("지친 상태(기운 20 미만)에서는 배운 게 반만 남는다", () => {
    const g = { ...newGame(), energy: 10 };
    const r = runWeek(g, ["study"]);
    expect(r.log[0]?.tired).toBe(true);
    expect(r.state.stats.smart).toBe(36); // 30 + 12/2
  });

  it("잠긴 선택지는 고를 수 없다", () => {
    const g = newGame(); // 비밀지킴 20 < 30
    expect(isLocked(WEEKS[0]!.choices[0]!, g.stats)).toBe(true);
    expect(choose(g, "a")).toBe(g);
  });

  it("고르게 가르치고 하루의 뜻을 따르면 '모두의 사서 AI'와 '이름이 돌아왔다'에 닿는다", () => {
    const g = play(
      [
        ["secret", "listen", "dontknow"],
        ["rules", "study", "rest"],
        ["dontknow", "listen", "secret"],
        ["study", "rest", "rules"],
      ],
      [["a"], ["a"], ["a"], ["a", "b"], ["c", "a"], ["c", "b"]],
    );
    expect(aiEnding(g.stats).id).toBe("librarian");
    expect(haruEnding(g.flags).id).toBe("home");
  });

  it("긁어오기만 하고 빠르게 넘기면 감시탑이나 고장 난 저울이 된다", () => {
    const g = play([["scrape", "scrape", "rest"]], [["b"], ["b"], ["b"], ["c"], ["b"], ["a"]]);
    expect(["tower", "scale", "liar"]).toContain(aiEnding(g.stats).id);
    expect(haruEnding(g.flags).id).toBe("left");
  });

  it("모든 잠긴 선택지는 적절히 키우면 6주 안에 열 수 있다", () => {
    const g = play(
      [
        ["secret", "listen", "dontknow"],
        ["rules", "secret", "rest"],
        ["dontknow", "listen", "rules"],
        ["secret", "rest", "rules"],
      ],
      [["a"], ["a"], ["a"], ["a"], ["c"], ["c"]],
    );
    expect(g.choices.join("")).toBe("aaaacc");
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
