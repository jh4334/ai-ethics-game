import { describe, expect, it } from "vitest";

import { cleanCode, parseLive, parseSeat } from "@/village/room";
import { emptyTally } from "@/village/tally";

describe("깜박마을: 수업 코드", () => {
  it("숫자 여섯 개만 남긴다", () => {
    expect(cleanCode(" 012 345-678")).toBe("012345");
    expect(cleanCode("가나다")).toBe("");
  });

  it("하루가 지난 자리와 깨진 저장은 잊는다", () => {
    const seat = { code: "012345", device: "d", at: 1000 };
    const day = 24 * 60 * 60 * 1000;
    expect(parseSeat(seat, 2000)).toEqual(seat);
    expect(parseSeat(seat, 1000 + day)).toBeNull();
    expect(parseSeat({ code: "12", device: "d", at: 1000 }, 2000)).toBeNull();
    expect(parseSeat(null, 0)).toBeNull();
  });

  it("DB가 준 까닭별 수를 빈칸 없이 채우고, 모르는 까닭은 버린다", () => {
    const t = parseLive({ before: { fast: 3, unknown: 9 }, after: {}, moved: 2 });
    expect(t).toEqual({
      before: { ...emptyTally().before, fast: 3 },
      after: emptyTally().after,
      moved: 2,
    });
    expect(parseLive(null)).toBeNull();
  });
});
