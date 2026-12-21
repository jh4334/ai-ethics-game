import { describe, expect, it } from "vitest";

import { blocked, findPath, KEEPER_POS, NIGHT_STOPS, NPCS, SCENE_AT, START } from "@/village/map";
import {
  allSeen,
  dawn,
  decide,
  hear,
  ledger,
  newProgress,
  parseProgress,
  readiness,
  reasonsFor,
  see,
  startDiscuss,
  stroll,
} from "@/village/state";
import {
  CHAPTER_NOS,
  CHAPTERS,
  MORNING,
  NIGHT_TO,
  NIGHT_WALK,
  REASON_IDS,
  reasonIds,
  REASONS,
  sceneIds,
  type Choice,
  type NpcId,
} from "@/village/story";
import { add, emptyTally, parseTally, sideTotal } from "@/village/tally";

const SIDES: Choice[] = ["open", "closed"];
const listen = (...n: NpcId[]) => n.reduce(hear, newProgress(1));

describe("깜박마을: 정답이 없도록 양쪽 무게가 같다", () => {
  it.each(CHAPTER_NOS)("%i장: 까닭은 3:3, 아침의 결과는 지킨 것 2 : 내준 것 2", (ch) => {
    expect(reasonIds(ch)).toHaveLength(6);
    for (const s of CHAPTERS[ch].sides) {
      expect(REASON_IDS.filter((r) => REASONS[r].side === s)).toHaveLength(3);
      expect(ledger(s).kept).toHaveLength(2);
      expect(ledger(s).given).toHaveLength(2);
    }
  });
  it.each(CHAPTER_NOS)("%i장: 한쪽이 지킨 곳은 반대쪽에서 내준 곳이다", (ch) => {
    const [a, b] = CHAPTERS[ch].sides;
    expect(MORNING[b].map((s) => s.at)).toEqual(sceneIds(ch));
    for (const s of MORNING[a]) {
      const other = MORNING[b].find((x) => x.at === s.at);
      expect(other).toBeDefined();
      expect(other?.kind).not.toBe(s.kind);
    }
  });
  it.each(CHAPTER_NOS)("%i장: 여섯 사람이 까닭을 하나씩 말한다", (ch) => {
    const { talk } = CHAPTERS[ch];
    const said = Object.values(talk).map((t) => t.reason);
    expect([...said].sort()).toEqual([...reasonIds(ch)].sort());
    for (const [npc, t] of Object.entries(talk)) expect(REASONS[t.reason].from).toBe(npc);
  });
});

describe("깜박마을: 진행", () => {
  it("한쪽 이야기만 들으면 정할 수 없다", () => {
    expect(readiness(listen("hansol"))).toBe("more");
    const p = listen("hansol", "danchu", "gureum");
    expect(readiness(p)).toBe("other");
    expect(decide(p, { choice: "open", reason: "fast" })).toBe(p);
  });

  it.each(SIDES)("%s: 처음엔 들은 까닭만, 토론 뒤에는 모두 고를 수 있다", (side) => {
    let p = listen("hansol", "danchu", "duru", "nuruk");
    expect(reasonsFor(p, side)).toHaveLength(2);
    expect(decide(p, { choice: "closed", reason: "hide" })).toBe(p);
    p = decide(p, { choice: side, reason: reasonsFor(p, side)[0]! });
    expect(p.phase).toBe("night");
    expect(dawn(p)).toBe(p);
    expect(parseProgress(JSON.stringify(stroll(p)), 1)).toEqual(stroll(p));
    p = dawn(stroll(stroll(stroll(stroll(p)))));
    expect(p.night).toBe(3);
    expect(p.phase).toBe("morning");
    expect(startDiscuss(p)).toBe(p);
    p = sceneIds(1).reduce(see, p);
    expect(allSeen(p)).toBe(true);
    p = startDiscuss(p);
    p = decide(p, { choice: "closed", reason: "hide" });
    expect(p.phase).toBe("done");
    expect(parseProgress(JSON.stringify(p), 1)).toEqual(p);
  });

  it("2장: 끝까지 가고, 1장의 선택·장면·기록은 받지 않는다", () => {
    let p = (["bori", "nuruk", "danchu", "duru"] as const).reduce(hear, newProgress(2));
    expect(readiness(p)).toBe("ready");
    expect(decide(p, { choice: "open", reason: "fast" })).toBe(p);
    p = decide(p, { choice: "write", reason: "voice" });
    expect(p.phase).toBe("night");
    p = dawn(stroll(stroll(stroll(p))));
    expect(see(p, "hansol")).toBe(p);
    p = startDiscuss(sceneIds(2).reduce(see, p));
    expect(p.phase).toBe("discuss");
    expect(decide(p, { choice: "closed", reason: "hide" })).toBe(p);
    p = decide(p, { choice: "self", reason: "whose" });
    expect(p.phase).toBe("done");
    const raw = JSON.stringify(p);
    expect(parseProgress(raw, 2)).toEqual(p);
    expect(parseProgress(raw, 1)).toBeNull();
  });

  it("장 번호가 없는 예전 기록은 1장으로 읽는다", () => {
    const old = '{"phase":"gather","heard":["fast"],"seen":[]}';
    expect(parseProgress(old, 1)).toEqual(listen("hansol"));
    expect(parseProgress(old, 2)).toBeNull();
  });

  it.each([
    null,
    "{",
    "null",
    '{"phase":"done","heard":[],"seen":[]}',
    '{"phase":"gather","heard":["x"],"seen":[]}',
    // 2장의 까닭을 1장 기록에 넣었다
    '{"phase":"gather","heard":["voice"],"seen":[]}',
    '{"phase":"night","heard":[],"seen":[],"night":9,"first":{"choice":"open","reason":"fast"}}',
    // 아무 이야기도 안 듣고 토론 단계
    '{"phase":"discuss","heard":[],"seen":[],"first":{"choice":"open","reason":"fast"}}',
    // 끝났는데 두 번째 답이 없다
    '{"phase":"done","heard":[],"seen":[],"first":{"choice":"open","reason":"fast"}}',
    // 눈을 뜨자고 했는데 까닭은 감자는 쪽이다
    '{"phase":"morning","heard":[],"seen":[],"first":{"choice":"open","reason":"hide"}}',
  ])("깨진 저장은 버린다: %s", (raw) => expect(parseProgress(raw, 1)).toBeNull());

  it("아침 장면은 같은 곳을 두 번 봐도 한 번만 센다", () => {
    let p = listen("hansol", "danchu", "duru", "nuruk");
    p = decide(p, { choice: "open", reason: "fast" });
    p = dawn(stroll(stroll(stroll(p))));
    p = see(see(p, "hill"), "hill");
    expect(p.seen).toEqual(["hill"]);
    expect(allSeen(p)).toBe(false);
  });
});

describe("깜박마을: 지도", () => {
  it("밤에는 사람이 서 있던 자리도 지나간다", () => {
    for (const { x, y } of Object.values(NPCS)) {
      expect(blocked(x, y)).toBe(true);
      expect(blocked(x, y, true)).toBe(false);
    }
  });
  it("모든 사람과 깜박 바로 옆까지 걸어갈 수 있다", () => {
    expect(blocked(START.x, START.y)).toBe(false);
    for (const walk of Object.values(NIGHT_WALK)) expect(walk).toHaveLength(NIGHT_STOPS.length);
    expect(NIGHT_TO).toHaveLength(NIGHT_STOPS.length);
    for (const s of NIGHT_STOPS) expect(findPath(START, s).at(-1)).toEqual(s);
    for (const p of [...Object.values(NPCS), KEEPER_POS]) {
      const end = findPath(START, p).at(-1)!;
      expect(Math.abs(end.x - p.x) + Math.abs(end.y - p.y)).toBe(1);
    }
  });
  it.each(CHAPTER_NOS)("%i장: 아침에 들르는 네 곳은 서로 다른 사람의 자리다", (ch) => {
    const spots = sceneIds(ch).map((s) => SCENE_AT[s]);
    expect(new Set(spots).size).toBe(4);
    for (const s of spots) expect(Object.values(NPCS)).toContain(s);
  });
});

describe("깜박마을: 선생님 집계", () => {
  it("0 아래로 내려가지 않고, 깨진 저장은 0으로 연다", () => {
    let t = add(emptyTally(), "before", "fast", 1);
    t = add(add(t, "before", "wish", 1), "before", "hide", -1);
    expect(sideTotal(t.before, "open")).toBe(2);
    expect(sideTotal(t.before, "closed")).toBe(0);
    expect(sideTotal(t.after, "open")).toBe(0);
    expect(parseTally("{}")).toEqual(emptyTally());
    expect(parseTally('{"before":{"fast":-1},"after":{}}')).toEqual(emptyTally());
    expect(parseTally(JSON.stringify(t))).toEqual(t);
  });
  it("2장이 생기기 전에 저장한 숫자도 그대로 읽는다", () => {
    const old = { before: { fast: 2, wish: 0, fog: 0, secret: 1, mistake: 0, hide: 0 }, after: {} };
    const t = parseTally(JSON.stringify(old));
    expect(t.before.fast).toBe(2);
    expect(t.before.secret).toBe(1);
    expect(t.before.voice).toBe(0);
    expect(sideTotal(t.after, "write")).toBe(0);
  });
});
