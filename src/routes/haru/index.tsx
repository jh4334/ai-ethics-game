import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import {
  COLS,
  ITEM_COUNT,
  REVEAL,
  ROWS,
  type ColKey,
  type OriginalPick,
  type View,
} from "@/haru/data";
import { cellKey, dotTip, evaluate, type Card, type Ch1Eval } from "@/haru/evaluate";
import { encodeResult, maskOf } from "@/haru/result-code";
import {
  buildSentences,
  checkSentences,
  emptySlots,
  fillText,
  WORD_BANK,
  type Sentence,
  type SlotValues,
} from "@/haru/sentences";
import { HARU_HEAD_LINKS } from "@/haru/head";

export const Route = createFileRoute("/haru/")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 1장 빈자리의 서랍" }],
    links: HARU_HEAD_LINKS,
  }),
  component: HaruChapter1,
});

type Scene = "intro" | "work" | "decide" | "sum" | "end";
type Line = [who: string, say: string];
type Clue = { id: string; title: string; text: string };

const FACES: Record<string, ReactNode> = {
  도트: <span className="dot" />,
  "담당 선생님": "🧑‍🏫",
  "": "📖",
};

const INTRO: Line[] = [
  [
    "",
    "축제 다음 날 아침. 출석부 17번 줄이 비어 있다. 어제 포스터를 같이 그린 하루의 이름이 없다.",
  ],
  ["도트", "어제 그 줄 끝에 내가 있었어. 지워진 문장 끝에 남은 점, 도트야."],
  ["도트", "하루는 학교에 왔어. 그런데 기록에서 이름만 사라졌어. 정확히는 어젯밤 00:17에."],
  ["도트", "단서는 축제 분실물 상자에 있을 거야."],
  [
    "담당 선생님",
    "마침 잘 왔다! 분실물 표를 복도에 붙여야 하는데 정리 좀 도와줄래? 원본 명단에는 받아 적은 게 전부 들어 있어.",
  ],
  ["도트", "물건은 주인에게 돌아가고, 몰라도 될 건 가려지게. 두 표를 따로 만들어 보자."],
];

const SAVE_KEY = "haru-casebook-v1";
const NOWRAP: ColKey[] = ["name", "cls", "mark", "phone"];

function HaruChapter1() {
  const [scene, setScene] = useState<Scene>("intro");
  const [goal, setGoal] = useState("사진 속 하루를 눌러 보세요");

  // 대사
  const [lines, setLines] = useState<Line[]>([]);
  const [lineIdx, setLineIdx] = useState(0);
  const afterTalk = useRef<(() => void) | null>(null);
  const [backlog, setBacklog] = useState<Line[]>([]);

  // 수첩 · 알림
  const [clues, setClues] = useState<Clue[]>([]);
  const [nbOpen, setNbOpen] = useState(false);
  const [nbTab, setNbTab] = useState<"clue" | "talk">("clue");
  const [ping, setPing] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  // 작업대
  const [view, setView] = useState<View>("board");
  const [hidden, setHidden] = useState<Record<View, Set<string>>>({
    board: new Set(),
    desk: new Set(),
  });
  const [tests, setTests] = useState(0);
  const [result, setResult] = useState<Ch1Eval | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [warned, setWarned] = useState(false);

  // 원본 · 정리
  const [pick, setPick] = useState<OriginalPick | null>(null);
  const [sents, setSents] = useState<Sentence[]>([]);
  const [slots, setSlots] = useState<SlotValues>([]);
  const [selWord, setSelWord] = useState<string | null>(null);
  const [selSlot, setSelSlot] = useState<[number, number] | null>(null);
  const [sumTries, setSumTries] = useState(0);
  const [sumCheck, setSumCheck] = useState<{ wrong: number; right: boolean[] } | null>(null);

  // 기록 · 공유
  const [team, setTeam] = useState(1);
  const [qr, setQr] = useState<string | null>(null);

  const talking = lineIdx < lines.length;

  const talk = useCallback((ls: Line[], done?: () => void) => {
    afterTalk.current = done ?? null;
    setLines(ls);
    setLineIdx(0);
    const first = ls[0];
    if (first) setBacklog((b) => [...b, first]);
  }, []);

  const nextLine = useCallback(() => {
    const n = lineIdx + 1;
    setLineIdx(n);
    const nl = lines[n];
    if (nl) setBacklog((b) => [...b, nl]);
    else if (afterTalk.current) {
      const done = afterTalk.current;
      afterTalk.current = null;
      done();
    }
  }, [lineIdx, lines]);

  useEffect(() => {
    if (!talking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        nextLine();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [talking, nextLine]);

  const toast = useCallback((msg: string, ms = 2600) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), ms);
  }, []);

  const clueIds = useRef(new Set<string>());
  const addClue = useCallback(
    (c: Clue) => {
      if (clueIds.current.has(c.id)) return;
      clueIds.current.add(c.id);
      setClues((cs) => [...cs, c]);
      setPing((p) => p + 1);
      toast(`📒 수첩에 단서 추가: ${c.title}`);
    },
    [toast],
  );

  // 도입이 끝나면 00:17 단서를 조금 늦게 남긴다
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => {
    if (!introDone) return;
    const t = window.setTimeout(
      () =>
        addClue({
          id: "time",
          title: "사라진 시각 00:17",
          text: "도트: 하루의 이름은 어젯밤 00:17에 기록에서 사라졌다.",
        }),
      2800,
    );
    return () => window.clearTimeout(t);
  }, [introDone, addClue]);

  const startIntro = () => {
    if (scene !== "intro" || talking) return;
    talk(INTRO, () => {
      setScene("work");
      setGoal("물건은 주인에게, 몰라도 될 정보는 리본 뒤로");
      addClue({
        id: "roll17",
        title: "출석부 17번 빈칸",
        text: "축제 다음 날 출석부 17번 줄에서 하루의 이름만 사라졌다.",
      });
      setIntroDone(true);
    });
  };

  // ---------- 표 조작 ----------
  const toggleCell = (key: string) =>
    setHidden((h) => {
      const s = new Set(h[view]);
      if (s.has(key)) s.delete(key);
      else s.add(key);
      return { ...h, [view]: s };
    });
  const toggleCol = (c: ColKey) =>
    setHidden((h) => {
      const keys = ROWS.map((r) => cellKey(r.id, c));
      const all = keys.every((k) => h[view].has(k));
      const s = new Set(h[view]);
      keys.forEach((k) => (all ? s.delete(k) : s.add(k)));
      return { ...h, [view]: s };
    });
  const resetView = () => setHidden((h) => ({ ...h, [view]: new Set() }));

  const say = (t: string) => {
    setTip(t);
    setBacklog((b) => [...b, ["도트", t]]);
  };

  const runTest = () => {
    const n = tests + 1;
    const res = evaluate(hidden);
    setTests(n);
    setResult(res);
    say(dotTip(n, res, ITEM_COUNT));
    if (res.markKept)
      addClue({
        id: "mark17",
        title: "스케치북 표식 ✎17",
        text: "아무도 찾아가지 않은 스케치북에 표식 ✎17이 붙어 있었다.",
      });
    if (res.leaks > 0)
      addClue({
        id: "leak",
        title: "복도 게시판은 누구나 읽는다",
        text: "게시판에 붙은 주소·연락처·메모는 지나가는 누구나 읽었다.",
      });
    const namesHidden = ROWS.filter((r) => r.name).every((r) =>
      hidden.board.has(cellKey(r.id, "name")),
    );
    if (namesHidden && res.direct >= 3)
      addClue({
        id: "markrule",
        title: "이름 대신 표식",
        text: "이름을 가려도 물건 표식이 보이면 주인은 자기 물건을 알아본다.",
      });
  };

  const confirm = () => {
    if (tests < 2 && !warned) {
      setWarned(true);
      say(
        "한 번만 더 다른 조합으로 펼쳐 볼래? 확정하면 바꿀 수 없어. (그래도 확정하려면 한 번 더 누르기)",
      );
      return;
    }
    const res = evaluate(hidden);
    setResult(res);
    setScene("decide");
    setGoal("원본 명단을 어떻게 할까?");
    toast(
      res.markKept
        ? "📌 스케치북 표식 ✎17을 남겼어요. 2장에서 이 표식으로 하루의 표를 대조합니다."
        : "📌 스케치북 표식을 지웠어요. 2장에서는 다른 방법으로 하루의 표를 찾아야 합니다.",
      4200,
    );
  };

  const choose = (p: OriginalPick) => {
    setPick(p);
    toast(REVEAL[p].toast, 3800);
  };

  // ---------- 빈칸 문장 ----------
  const toSummary = () => {
    const s = buildSentences(result?.markKept ?? false);
    setSents(s);
    setSlots(emptySlots(s));
    setScene("sum");
    setGoal("오늘 알아낸 것을 문장으로");
  };
  const sumDone = sumCheck?.wrong === 0;
  const putWord = (i: number, j: number, w: string | null) =>
    setSlots((v) => v.map((row, ri) => (ri === i ? row.map((x, rj) => (rj === j ? w : x)) : row)));
  const clickSlot = (i: number, j: number) => {
    if (sumDone) return;
    if (selWord) {
      putWord(i, j, selWord);
      setSelWord(null);
      setSelSlot(null);
    } else if (slots[i]?.[j]) putWord(i, j, null);
    else setSelSlot([i, j]);
  };
  const clickWord = (w: string) => {
    if (sumDone) return;
    if (selSlot) {
      putWord(selSlot[0], selSlot[1], w);
      setSelSlot(null);
      return;
    }
    setSelWord((cur) => (cur === w ? null : w));
  };
  const checkSum = () => {
    setSumTries((n) => n + 1);
    setSumCheck(checkSentences(sents, slots));
  };

  // ---------- 기록 ----------
  const toRecord = () => {
    if (!result || !pick) return;
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          ch1: {
            markKept: result.markKept,
            returned: result.returned,
            leaks: result.leaks,
            original: pick,
            tests,
          },
        }),
      );
    } catch {
      /* 저장 불가 기기에서는 이번 판만 진행 */
    }
    setToastMsg(null);
    setScene("end");
    setGoal("1장 끝 · 다음: 저울나무가 기운 쪽");
  };

  const code =
    result && pick
      ? encodeResult({
          team,
          markKept: result.markKept,
          returned: result.returned,
          direct: result.direct,
          leaks: result.leaks,
          original: pick,
          tests,
          sentencesOk: !!sumDone,
          board: maskOf(hidden, "board"),
          desk: maskOf(hidden, "desk"),
        })
      : "";

  useEffect(() => {
    if (scene !== "end" || !code) return;
    let alive = true;
    QRCode.toDataURL(code, { margin: 1, width: 300, errorCorrectionLevel: "M" })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [scene, code]);

  const hideList = (v: View) => {
    const out: string[] = [];
    for (const c of COLS) {
      const withVal = ROWS.filter((r) => r[c.k]);
      const n = withVal.filter((r) => hidden[v].has(cellKey(r.id, c.k))).length;
      if (n && n === withVal.length) out.push(`${c.label} 전체`);
      else if (n) out.push(`${c.label} ${n}칸`);
    }
    return out.join(", ") || "가린 칸 없음";
  };

  const cur = lines[lineIdx];

  return (
    <div className="haru">
      <main className="book">
        <header className="top">
          <span className="chip">1장</span>
          <h1>빈자리의 서랍</h1>
          <span className="goal">{goal}</span>
          <button
            key={ping}
            className={`nbBtn ${ping ? "ping" : ""}`}
            onClick={() => setNbOpen(true)}
            aria-label="사건책 수첩 열기"
          >
            📒 사건책 수첩 {clues.length}
          </button>
        </header>

        {scene === "intro" && (
          <section className="scene intro">
            <div className="page">
              <div className="polaroid">
                <svg viewBox="0 0 440 280" aria-label="어제 축제 사진">
                  <rect width="440" height="280" fill="#2b3560" />
                  <path
                    d="M0 40 Q110 70 220 40 T440 40"
                    stroke="#f6efdf55"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <circle cx="60" cy="52" r="11" fill="#f2c14e" />
                  <circle cx="150" cy="58" r="11" fill="#f08a5d" />
                  <circle cx="245" cy="50" r="11" fill="#f2c14e" />
                  <circle cx="335" cy="55" r="11" fill="#9ad1b9" />
                  <circle cx="410" cy="46" r="11" fill="#f08a5d" />
                  <rect y="215" width="440" height="65" fill="#1e2546" />
                  <g fill="#c9b38a">
                    <circle cx="90" cy="150" r="20" />
                    <rect x="70" y="170" width="40" height="55" rx="14" />
                    <circle cx="170" cy="145" r="20" />
                    <rect x="150" y="165" width="40" height="60" rx="14" />
                    <circle cx="350" cy="150" r="20" />
                    <rect x="330" y="170" width="40" height="55" rx="14" />
                  </g>
                  <rect
                    x="205"
                    y="95"
                    width="90"
                    height="70"
                    fill="#f6efdf"
                    transform="rotate(-4 250 130)"
                  />
                  <path
                    d="M218 145 Q240 105 262 140 T285 120"
                    stroke="#f2c14e"
                    strokeWidth="4"
                    fill="none"
                    transform="rotate(-4 250 130)"
                  />
                  <g
                    className="haru-hit"
                    role="button"
                    tabIndex={0}
                    aria-label="사진 속 하루"
                    data-testid="haru"
                    onClick={startIntro}
                    onKeyDown={(e) => e.key === "Enter" && startIntro()}
                  >
                    <circle cx="265" cy="160" r="46" fill="#f2c14e" opacity=".35">
                      <animate
                        attributeName="r"
                        values="40;48;40"
                        dur="1.8s"
                        repeatCount="indefinite"
                      />
                    </circle>
                    <circle cx="265" cy="148" r="21" fill="#f6efdf" />
                    <rect x="244" y="169" width="42" height="56" rx="14" fill="#f6efdf" />
                    <rect
                      x="282"
                      y="176"
                      width="5"
                      height="34"
                      rx="2"
                      fill="#f2c14e"
                      transform="rotate(25 284 190)"
                    />
                  </g>
                </svg>
                <div className="cap">축제 전날, 포스터 완성!</div>
              </div>
              {!talking && <div className="tap-hint">↑ 사진 속 하루를 눌러 보세요</div>}
            </div>
            <div className="page">
              <div className="roll">
                <h3>5학년 1반 출석부 · 축제 다음 날</h3>
                <ol start={14}>
                  <li>이도윤</li>
                  <li>장서준</li>
                  <li>정유나</li>
                  <li className="blank">하루</li>
                  <li>최서아</li>
                  <li>한지호</li>
                </ol>
              </div>
            </div>
          </section>
        )}

        {scene === "work" && (
          <section className="scene work">
            <div className="desk">
              <div className="tabs">
                <button
                  className={`tab ${view === "board" ? "on" : ""}`}
                  onClick={() => setView("board")}
                >
                  복도 게시판용<small>지나가는 누구나 읽어요</small>
                </button>
                <button
                  className={`tab ${view === "desk" ? "on" : ""}`}
                  onClick={() => setView("desk")}
                >
                  담당 선생님 책상용<small>찾아가지 않은 물건을 연락할 때</small>
                </button>
              </div>
              <div className="sheet">
                <p className="where">
                  {view === "board"
                    ? "복도 게시판에 붙일 분실물 표"
                    : "담당 선생님 책상에 둘 연락용 표"}
                </p>
                <table>
                  <thead>
                    <tr>
                      {COLS.map((c) => (
                        <th
                          key={c.k}
                          data-col={c.k}
                          title="한 줄 통째로 가리기/보이기"
                          onClick={() => toggleCol(c.k)}
                        >
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ROWS.map((r) => (
                      <tr key={r.id}>
                        {COLS.map((c) => {
                          const key = cellKey(r.id, c.k);
                          const cls = [
                            hidden[view].has(key) ? "hid" : "",
                            c.k === "name" ? "namecell" : "",
                            NOWRAP.includes(c.k) ? "nowrap" : "",
                          ]
                            .join(" ")
                            .trim();
                          const val = r[c.k];
                          return (
                            <td
                              key={c.k}
                              className={cls}
                              data-r={r.id}
                              data-c={c.k}
                              onClick={() => toggleCell(key)}
                            >
                              {c.k === "mark" ? (
                                <span className="mk">{val}</span>
                              ) : (
                                val || <span className="none">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="legend">
                칸을 누르면 검은 리본으로 가려져요. 맨 위 제목을 누르면 한 줄을 통째로 가립니다. 두
                표를 각각 따로 정해요.
              </p>
              <div className="btnrow">
                <button className="btn" data-testid="test" onClick={runTest}>
                  펼쳐 보기 — 이 표로 하루를 보내 보자
                </button>
                <button className="btn ghost" onClick={resetView}>
                  처음 표로
                </button>
              </div>
            </div>
            <aside className="side">
              <h2>표를 읽은 사람들</h2>
              <div className="tally">
                <div>
                  <strong data-testid="returned">
                    {result ? `${result.returned} / ${ITEM_COUNT}` : "–"}
                  </strong>
                  주인에게 돌아간 물건
                  {result && (
                    <small>
                      게시판에서 바로 {result.direct} · 선생님 연락{" "}
                      {result.returned - result.direct}
                    </small>
                  )}
                </div>
                <div>
                  <strong data-testid="leaks">{result ? `${result.leaks}곳` : "–"}</strong>몰라도 될
                  정보가 보인 곳
                </div>
              </div>
              <div className="readers">
                {tip && (
                  <div className="card clue">
                    <b>도트</b>
                    <br />
                    {tip}
                  </div>
                )}
                {result && tests > 0 ? (
                  result.cards.map((c: Card, i) => (
                    <div
                      key={`${tests}-${i}`}
                      className={`card ${c.tone}`}
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <b>{c.who}</b>
                      <br />
                      {c.text}
                    </div>
                  ))
                ) : (
                  <p className="empty">
                    아직 펼쳐 보지 않았어요.
                    <br />
                    표를 고친 다음 <b>펼쳐 보기</b>를 누르면, 실제로 이 표를 읽은 사람들에게 무슨
                    일이 생기는지 보여요.
                  </p>
                )}
              </div>
              {tests > 0 && <p className="log">시험 {tests}번째</p>}
              <button
                className="btn"
                data-testid="confirm"
                disabled={tests === 0}
                onClick={confirm}
              >
                이 두 표로 확정하기
              </button>
            </aside>
          </section>
        )}

        {scene === "decide" && (
          <section className="scene center">
            <p className="q">표는 붙였어. 그런데 처음 받아 적은 원본 명단은?</p>
            <p className="sub">
              원본에는 주소, 연락처, 상담 메모까지 모두 적혀 있어요. 두 길은 서로 다른 것을 지키고,
              서로 다른 것을 치러요.
            </p>
            <div className="opts">
              <button
                className={`opt ${pick && pick !== "shred" ? "dim" : ""}`}
                data-pick="shred"
                onClick={() => choose("shred")}
              >
                <span className="t">✂ 필요한 줄만 옮기고 원본은 파쇄한다</span>하루가 숨기고 싶었던
                메모가 다시는 남지 않아요.
              </button>
              <button
                className={`opt ${pick && pick !== "box" ? "dim" : ""}`}
                data-pick="box"
                onClick={() => choose("box")}
              >
                <span className="t">🔒 원본을 달빛 상자에 잠그고, 연 사람을 기록한다</span>나중에
                잘못된 걸 다시 확인할 수 있어요.
              </button>
            </div>
            {pick && (
              <>
                <div className="reveal">
                  <b>지킨 것</b> — {REVEAL[pick].keep}
                  <br />
                  <b>치른 것</b> — {REVEAL[pick].cost}
                  <br />
                  <span className="nx">▸ {REVEAL[pick].next}</span>
                </div>
                <button className="btn" data-testid="to-sum" onClick={toSummary}>
                  사건 정리하기
                </button>
              </>
            )}
          </section>
        )}

        {scene === "sum" && (
          <section className="scene center">
            <p className="q">수첩을 보며 오늘 알아낸 것을 문장으로 정리하자</p>
            <p className="sub">
              단어를 고른 다음 빈칸을 누르세요. 빈칸을 다시 누르면 비워집니다. 수첩(📒)을 열어 봐도
              돼요.
            </p>
            <div className="sentences">
              {sents.map((s, i) => (
                <div key={i} className={`sent ${sumCheck?.right[i] ? "right" : ""}`}>
                  {i + 1}.{" "}
                  {s.t.split(/(\{\d\})/).map((part, k) => {
                    const m = part.match(/^\{(\d)\}$/);
                    if (!m) return <span key={k}>{part}</span>;
                    const j = Number(m[1]);
                    const v = slots[i]?.[j];
                    const sel = selSlot?.[0] === i && selSlot?.[1] === j;
                    return (
                      <button
                        key={k}
                        className={`slot ${v ? "filled" : ""} ${sel ? "sel" : ""}`}
                        data-s={`${i}:${j}`}
                        onClick={() => clickSlot(i, j)}
                      >
                        {v ?? " "}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="bank">
              {WORD_BANK.map((w) => (
                <button
                  key={w}
                  className={`word ${selWord === w ? "sel" : ""}`}
                  data-w={w}
                  onClick={() => clickWord(w)}
                >
                  {w}
                </button>
              ))}
            </div>
            <p className="fb" data-testid="fb">
              {sumCheck &&
                (sumCheck.wrong === 0
                  ? "모두 맞았어! 이 문장들이 사건책에 적혀요."
                  : sumCheck.wrong === 1
                    ? "거의 다 왔어. 틀린 빈칸이 1개야."
                    : `아직 틀린 빈칸이 ${sumCheck.wrong}개 있어. 초록색 문장은 맞은 문장이야. 수첩(📒)을 다시 열어 봐.`)}
            </p>
            <div className="btnrow">
              {!sumDone && (
                <button className="btn" data-testid="check" onClick={checkSum}>
                  맞춰 보기
                </button>
              )}
              {(sumDone || sumTries >= 3) && (
                <button
                  className={`btn ${sumDone ? "" : "ghost"}`}
                  data-testid="to-record"
                  onClick={toRecord}
                >
                  1장 기록 남기기
                </button>
              )}
            </div>
          </section>
        )}

        {scene === "end" && result && pick && (
          <section className="scene center">
            <div className="record">
              <h3>우리 짝의 사건책 · 1장 빈자리의 서랍</h3>
              <dl>
                <dt>우리가 본 단서</dt>
                <dd>{clues.map((c) => c.title).join(" · ")}</dd>
                <dt>우리가 정리한 문장</dt>
                <dd>
                  {sents.map((s, i) => (
                    <div key={i}>
                      {fillText(s, slots[i] ?? [])
                        .split(/(____)/)
                        .map((p, k) =>
                          p === "____" ? <u key={k}>____</u> : <span key={k}>{p}</span>,
                        )}
                    </div>
                  ))}
                </dd>
                <dt>한 행동</dt>
                <dd>
                  복도 게시판: {hideList("board")}
                  <br />
                  선생님 책상: {hideList("desk")}
                  <br />
                  시험해 본 횟수: {tests}번
                </dd>
                <dt>결과</dt>
                <dd>
                  주인에게 돌아간 물건 {result.returned}/{ITEM_COUNT} · 몰라도 될 정보가 보인 곳{" "}
                  {result.leaks}곳
                </dd>
                <dt>원본 명단</dt>
                <dd>
                  {REVEAL[pick].label} — 지킨 것: {REVEAL[pick].keep} / 치른 것: {REVEAL[pick].cost}
                </dd>
                <dt>다시 한다면</dt>
                <dd style={{ borderBottom: "1px solid #ccc", height: "2.2em" }} />
              </dl>
            </div>
            <div className="share">
              {qr ? (
                <img src={qr} alt="선생님 화면에 보여 줄 결과 QR" data-testid="qr" />
              ) : (
                <div style={{ width: 150, height: 150 }} />
              )}
              <div>
                <p style={{ margin: "0 0 8px", fontWeight: "bold" }}>
                  선생님 화면에 우리 결과 보내기
                </p>
                <label>
                  우리 짝 번호{" "}
                  <select
                    value={team}
                    onChange={(e) => setTeam(Number(e.target.value))}
                    data-testid="team"
                  >
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}번 짝
                      </option>
                    ))}
                  </select>
                </label>
                <p className="muted" style={{ marginTop: 8 }}>
                  선생님이 이 QR을 찍으면 반 전체 비교 화면에 우리 선택이 모여요. 이름이나
                  개인정보는 들어가지 않고 선택 결과만 들어 있어요.
                </p>
                <code data-testid="code">{code}</code>
              </div>
            </div>
            <div className="btnrow">
              <button className="btn" onClick={() => window.print()}>
                기록 인쇄
              </button>
              <button className="btn ghost" onClick={() => window.location.reload()}>
                처음부터 다시
              </button>
              <Link to="/haru/teacher" className="btn ghost">
                선생님 화면
              </Link>
            </div>
          </section>
        )}

        <aside
          className={`notebook ${nbOpen ? "on" : ""}`}
          aria-label="사건책 수첩"
          aria-hidden={!nbOpen}
        >
          <header>
            <h2>사건책 수첩</h2>
            <button onClick={() => setNbOpen(false)} aria-label="수첩 닫기">
              ✕
            </button>
          </header>
          <div className="nbTabs">
            <button className={nbTab === "clue" ? "on" : ""} onClick={() => setNbTab("clue")}>
              모은 단서
            </button>
            <button className={nbTab === "talk" ? "on" : ""} onClick={() => setNbTab("talk")}>
              지난 대사
            </button>
          </div>
          <div className="nbList" data-testid="nb-list">
            {nbTab === "clue" ? (
              clues.length ? (
                clues.map((c) => (
                  <div className="e" key={c.id}>
                    <b>{c.title}</b>
                    <br />
                    {c.text}
                  </div>
                ))
              ) : (
                <p className="empty">아직 모은 단서가 없어요.</p>
              )
            ) : backlog.length ? (
              backlog.map(([w, s], i) => (
                <div className="e" key={i}>
                  <b>{w || "이야기"}</b>
                  <br />
                  {s}
                </div>
              ))
            ) : (
              <p className="empty">아직 나눈 대화가 없어요.</p>
            )}
          </div>
        </aside>

        <div className={`toast ${toastMsg ? "on" : ""}`} role="status">
          {toastMsg}
        </div>

        {talking && cur && (
          <button className="talk" onClick={nextLine} data-testid="talk">
            <span className="face">{FACES[cur[0]] ?? "🙂"}</span>
            <span className="who">{cur[0]}</span>
            <span className="say">{cur[1]}</span>
            <span className="next">눌러서 계속 ▸</span>
          </button>
        )}
      </main>
    </div>
  );
}
