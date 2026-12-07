import { describe, expect, it } from "vitest";

import { buildScene, chat, guests, type Ctx, type Id } from "@/haru/cine/scenes";
import { WEEKS } from "@/haru/raise/data";

const IDS: Id[] = ["a", "b", "c"];
const FLAGS = [[], ["practice"], ["opened"], ["kept"]];
const ctxs: Ctx[] = IDS.flatMap((one) =>
  IDS.flatMap((rest) =>
    FLAGS.flatMap((flags) =>
      [10, 80].map((heart) => ({ choices: [one, rest, rest, rest, rest], flags, heart })),
    ),
  ),
);
const at = (week: number, ctx: Ctx) => buildScene(week, ctx);

describe("2~6주차 장면", () => {
  it("앞에서 무엇을 골랐든 매주 a·b·c 세 길이 모두 열려 있고, 각 길은 기록으로 끝난다", () => {
    for (const w of WEEKS.slice(1))
      for (const ctx of ctxs) {
        const s = at(w.n, ctx);
        const open = [s.hold.choice, ...s.taps, ...(s.mid?.taps ?? [])]
          .map((x) => (typeof x === "string" ? x : x.choice))
          .sort();
        expect(open, `${w.n}주차`).toEqual(IDS);
        for (const id of IDS) expect(s.after[id].at(-1)?.record, `${w.n}${id}`).toBeDefined();
      }
  });

  it("민서와 손글씨를 연습했어도 확신은 규칙(60%)에 못 미쳐, 결국 사람이 정해야 한다", () => {
    const base: Ctx = { choices: ["a"], flags: [], heart: 80 };
    const plain = guests(base).at(-1)!.sure;
    const practiced = guests({ ...base, flags: ["practice"] }).at(-1)!.sure;
    expect(practiced).toBeGreaterThan(plain);
    expect(practiced).toBeLessThan(60);
  });

  it("1주차에 지킨 민서의 마음이 4주차 단체방의 말을 바꾼다", () => {
    const say = (heart: number) =>
      chat({ choices: [], flags: [], heart }).find((m) => m.who === "민서")?.say;
    expect(say(80)).not.toBe(say(10));
    expect(chat({ choices: [], flags: [], heart: 10 }).at(-1)?.who).toBe("하루");
  });

  it("5주차의 까닭과 증거, 6주차 하루의 기억은 앞선 선택마다 다르다", () => {
    const intro = (week: number, choices: Id[]) =>
      at(week, { choices, flags: [], heart: 50 }).intro.map((c) => c.say);
    expect(new Set(IDS.map((x) => intro(5, [x, "a"])[1])).size).toBe(3);
    expect(
      new Set(IDS.map((x) => at(5, { choices: ["a", x], flags: [], heart: 50 }).plea[0]?.say)).size,
    ).toBe(3);
    for (const i of [1, 2, 3])
      expect(new Set(IDS.map((x) => intro(6, [x, x, x, x, x])[i])).size).toBe(3);
  });
});
