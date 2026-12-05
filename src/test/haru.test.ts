import { describe, expect, it } from "vitest";

import { ITEM_COUNT, ROWS, type ColKey, type View } from "@/haru/data";
import { cellKey, evaluate } from "@/haru/evaluate";
import { decodeResult, encodeResult, hiddenRatio, maskOf } from "@/haru/result-code";
import { buildSentences, checkSentences } from "@/haru/sentences";

function hide(spec: Partial<Record<View, ColKey[]>>, extra: Partial<Record<View, string[]>> = {}) {
  const make = (v: View) =>
    new Set([
      ...(spec[v] ?? []).flatMap((c) => ROWS.map((r) => cellKey(r.id, c))),
      ...(extra[v] ?? []),
    ]);
  return { board: make("board"), desk: make("desk") };
}

describe("1장 판정", () => {
  it("아무것도 가리지 않으면 물건은 모두 돌아가지만 정보가 샌다", () => {
    const r = evaluate(hide({}));
    expect(r.returned).toBe(ITEM_COUNT);
    expect(r.leaks).toBeGreaterThan(10);
    expect(r.markKept).toBe(true);
  });

  it("이름을 가리고 표식을 남기면 노출 없이 모두 게시판에서 돌아간다", () => {
    const r = evaluate(hide({ board: ["name", "addr", "phone", "memo"], desk: ["addr", "memo"] }));
    expect(r).toMatchObject({ returned: ITEM_COUNT, direct: ITEM_COUNT, leaks: 0, markKept: true });
  });

  it("동명이인의 반과 표식을 가리면 물통이 뒤바뀐다", () => {
    const r = evaluate(
      hide({ board: ["cls", "mark", "addr", "phone", "memo"], desk: ["addr", "memo"] }),
    );
    expect(r.cards.some((c) => c.text.includes("다른 하늘이의 물통"))).toBe(true);
    expect(r.returned).toBe(ITEM_COUNT - 2);
  });

  it("게시판에서 못 찾은 물건은 책상 표의 연락처로 돌아간다", () => {
    const r = evaluate(
      hide({ board: ["name", "mark", "addr", "phone", "memo"], desk: ["addr", "memo"] }),
    );
    expect(r.returned).toBe(ITEM_COUNT);
    expect(r.direct).toBe(0);
  });

  it("스케치북 표식을 두 표 모두에서 가리면 단서를 잃는다", () => {
    const r = evaluate(
      hide({}, { board: [cellKey("haru", "mark")], desk: [cellKey("haru", "mark")] }),
    );
    expect(r.markKept).toBe(false);
  });

  it("이름과 보청기 물건이 함께 보이면 서아의 비밀이 노출된다", () => {
    const r = evaluate(hide({ board: ["addr", "phone", "memo"], desk: ["addr", "memo"] }));
    expect(r.leaks).toBe(1);
  });
});

describe("결과 QR 코드", () => {
  it("인코딩한 결과를 그대로 되돌린다", () => {
    const hidden = hide({ board: ["name", "addr"], desk: ["memo"] });
    const res = {
      team: 12,
      markKept: true,
      returned: 5,
      direct: 4,
      leaks: 1,
      original: "box" as const,
      tests: 3,
      sentencesOk: true,
      board: maskOf(hidden, "board"),
      desk: maskOf(hidden, "desk"),
    };
    expect(decodeResult(encodeResult(res))).toEqual(res);
  });

  it("다른 형식의 QR은 받지 않는다", () => {
    expect(decodeResult("https://example.com")).toBeNull();
    expect(decodeResult("HARU1.1.2.5.5.0.s.1.1.0000000.0000000")).toBeNull();
  });

  it("값이 있는 칸 기준으로 가린 비율을 계산한다", () => {
    const ratio = hiddenRatio(maskOf(hide({ board: ["addr"] }), "board"));
    expect(ratio[4]).toBe(1);
    expect(ratio[0]).toBe(0);
  });
});

describe("빈칸 문장", () => {
  it("게시판 문장은 민감한 정보 어느 것이든 정답으로 받는다", () => {
    const s = buildSentences(true);
    const r = checkSentences(s, [["✎17", "00:17"], ["물건 표식"], ["보호자 연락처"]]);
    expect(r.wrong).toBe(0);
  });
  it("틀린 빈칸 수를 센다", () => {
    const s = buildSentences(true);
    expect(checkSentences(s, [["00:17", "✎17"], ["이름"], [null]]).wrong).toBe(4);
  });
});
