import { describe, expect, it } from "vitest";

import { START } from "@/haru/raise/data";
import { newGame } from "@/haru/raise/engine";
import {
  clampHeart,
  dotForm,
  finishVisit,
  finishWeek1,
  HEART_START,
  optOpen,
  pendingVisit,
  VISITS,
  visitFor,
  WEEK1,
  type Opt,
} from "@/haru/raise/story";

/** 첫 장면부터 갈 수 있는 모든 길을 끝까지 걷는다. */
function walk(
  clues: string[],
  id = "first",
  heart = HEART_START,
  path: string[] = [],
): { heart: number; path: string[]; last: Opt }[] {
  const node = WEEK1[id]!;
  return node.opts
    .filter((o) => optOpen(o, clues, START))
    .flatMap((o) => {
      const h = clampHeart(heart + o.heart);
      const p = [...path, `${id}:${o.id}`];
      return o.to ? walk(clues, o.to, h, p) : [{ heart: h, path: p, last: o }];
    });
}

describe("1주차 대면", () => {
  it("모든 길이 세 번 고르면 주차 선택(a·b·c)으로 끝난다", () => {
    for (const r of walk(["list", "sketch", "board"])) {
      expect(r.path).toHaveLength(3);
      expect(r.last.choice).toBeDefined();
    }
  });

  it("단서를 하나도 못 찾아도 어느 장면에서든 개인정보를 지키는 길이 있다", () => {
    const ends = walk([]);
    for (const first of ["stop", "ask", "post"]) {
      const mine = ends.filter((r) => r.path[0] === `first:${first}`);
      expect(mine.some((r) => r.last.choice === "c")).toBe(true);
    }
  });

  it("2주차에 서로 다른 세 사건이 모두 나올 수 있다", () => {
    const got = new Set(walk([]).map((r) => visitFor(r.last.choice!, r.heart)));
    expect(got).toEqual(new Set(["ticket", "sketch", "rumor"]));
  });

  it("명단을 전부 붙이면 민서의 마음과 상관없이 소문 사건으로 이어진다", () => {
    expect(visitFor("b", 100)).toBe("rumor");
  });

  it("단서로 연 선택은 능력치가 모자라도 기록된다", () => {
    const g = finishWeek1(newGame(), "a", 80, ["first:stop"], ["sketch"]);
    expect(g.week).toBe(2);
    expect(g.choices).toEqual(["a"]);
    expect(pendingVisit(g)).toBe("ticket");
  });

  it("방문은 한 번만 일어나고, 예전 저장에서는 일어나지 않는다", () => {
    const g = finishWeek1(newGame(), "c", 80, [], []);
    const v = finishVisit(g, "ticket", VISITS.ticket.node.opts[0]!);
    expect(v.stats.fair).toBe(g.stats.fair + 8);
    expect(pendingVisit(v)).toBeNull();
    expect(pendingVisit({ ...newGame(), week: 2, choices: ["a"] })).toBeNull();
  });
});

describe("도트의 성장", () => {
  it("아기 → 어린이 → 가르친 내용에 따른 모습으로 바뀐다", () => {
    expect(dotForm(1, START)).toBe("baby");
    expect(dotForm(2, START)).toBe("child");
    expect(dotForm(5, { ...START, smart: 90 })).toBe("scholar");
    expect(dotForm(5, { ...START, fair: 90 })).toBe("judge");
    expect(dotForm(6, { ...START, privacy: 90 })).toBe("keeper");
    expect(dotForm(6, { ...START, honest: 90 })).toBe("lantern");
  });
});
