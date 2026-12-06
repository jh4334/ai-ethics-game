import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { HARU_HEAD_LINKS } from "@/haru/head";
import { encodeRaise } from "@/haru/raise/code";
import {
  ACTIVITIES,
  PICKS_PER_WEEK,
  STATS,
  WEEKS,
  type Choice,
  type Stats,
} from "@/haru/raise/data";
import { Dot } from "@/haru/raise/Dot";
import {
  aiEnding,
  choose,
  haruEnding,
  isLocked,
  mood,
  newGame,
  runWeek,
  type ActivityLog,
  type GameState,
} from "@/haru/raise/engine";

export const Route = createFileRoute("/haru/")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 도트 키우기" }],
    links: HARU_HEAD_LINKS,
  }),
  component: RaiseDot,
});

type Scene = "title" | "brief" | "schedule" | "result" | "event" | "ending";
type Line = [who: string, say: string];

const SAVE = "haru-raise-v1";

const PROLOGUE: Line[] = [
  ["", "새 학기 첫날, 학교에 AI 도우미 '도트'가 도착했다."],
  ["담당 선생님", "도트는 아직 아무것도 몰라. 6주 동안 네가 도트의 첫 선생님이 되어 줄래?"],
  ["도트", "안녕! 난 도트야. 지워진 문장 끝에 남는 점처럼 작지만… 뭐든 배울 수 있어."],
  ["", "그런데 그날 밤 00:17. 출석부에서 '하루'라는 아이의 이름이 사라졌다."],
  ["도트", "하루…? 나도 잘 모르겠어. 우리 같이 알아내자. 대신 나를 잘 가르쳐 줘."],
];

const FACES: Record<string, ReactNode> = {
  도트: <span className="dot" />,
  "담당 선생님": "🧑‍🏫",
  하루: "🎨",
  "": "📖",
};

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

function RaiseDot() {
  const [game, setGame] = useState<GameState>(newGame);
  const [scene, setScene] = useState<Scene>("title");
  const [saved, setSaved] = useState<GameState | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [log, setLog] = useState<ActivityLog[]>([]);
  const [shown, setShown] = useState(0); // 결과를 하나씩 보여 주기
  const [picked, setPicked] = useState<Choice | null>(null);
  const [evIdx, setEvIdx] = useState(0);
  const [lastDelta, setLastDelta] = useState<Partial<Stats>>({});
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [team, setTeam] = useState(1);
  const [qr, setQr] = useState<string | null>(null);

  // 대사
  const [lines, setLines] = useState<Line[]>([]);
  const [idx, setIdx] = useState(0);
  const after = useRef<(() => void) | null>(null);
  const talking = idx < lines.length;
  const talk = (ls: Line[], done?: () => void) => {
    after.current = done ?? null;
    setLines(ls);
    setIdx(0);
  };
  const next = useCallback(() => {
    const n = idx + 1;
    setIdx(n);
    if (n >= lines.length && after.current) {
      const d = after.current;
      after.current = null;
      d();
    }
  }, [idx, lines.length]);
  useEffect(() => {
    if (!talking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [talking, next]);

  const showToast = (m: string, ms = 3200) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  };

  useEffect(() => setSaved(load()), []);
  const persist = (g: GameState) => {
    try {
      localStorage.setItem(SAVE, JSON.stringify(g));
    } catch {
      /* 저장 불가 기기 */
    }
  };

  const week = WEEKS[game.week - 1];
  const ev = WEEKS[evIdx];
  const done = game.week > WEEKS.length;
  const m = mood(game.stats, game.energy);

  // ---------- 흐름 ----------
  const start = () => {
    const g = newGame();
    setGame(g);
    persist(g);
    talk(PROLOGUE, () => setScene("brief"));
  };
  const resume = () => {
    if (!saved) return;
    setGame(saved);
    setScene(saved.week > WEEKS.length ? "ending" : "brief");
  };

  // 같은 활동을 여러 번 넣을 수 있다(프린세스메이커식 일정 칸)
  const addPick = (id: string) => setPicks((p) => (p.length < PICKS_PER_WEEK ? [...p, id] : p));
  const removePick = (i: number) => setPicks((p) => p.filter((_, j) => j !== i));

  const plannedEnergy = picks.reduce(
    (e, id) => Math.max(0, Math.min(100, e + (ACTIVITIES.find((a) => a.id === id)?.energy ?? 0))),
    game.energy,
  );

  const spendWeek = () => {
    const r = runWeek(game, picks);
    setLog(r.log);
    setShown(0);
    setGame(r.state);
    setScene("result");
  };
  useEffect(() => {
    if (scene !== "result" || shown >= log.length) return;
    const t = window.setTimeout(() => setShown((s) => s + 1), 650);
    return () => window.clearTimeout(t);
  }, [scene, shown, log.length]);

  const toEvent = () => {
    if (!week) return;
    setPicked(null);
    setEvIdx(game.week - 1);
    talk(
      week.scene.map(
        (s) => (s.startsWith("하루:") ? ["하루", s.slice(3).trim()] : ["", s]) as Line,
      ),
      () => setScene("event"),
    );
    setScene("event");
  };

  const pickChoice = (c: Choice) => {
    if (picked || isLocked(c, game.stats)) return;
    const g = choose(game, c.id);
    setLastDelta(c.delta);
    setPicked(c);
    setGame(g);
    persist(g);
    if (c.memory) showToast(`📌 ${c.memory}`);
  };

  const nextWeek = () => {
    setPicks([]);
    setPicked(null);
    setLastDelta({});
    if (game.week > WEEKS.length) {
      setScene("ending");
      return;
    }
    setScene("brief");
  };

  // ---------- 엔딩 ----------
  const ai = aiEnding(game.stats);
  const haru = haruEnding(game.flags);
  const code = done
    ? encodeRaise({
        team,
        ai: ai.id,
        haru: haru.id,
        choices: game.choices.join(""),
        stats: game.stats,
      })
    : "";
  useEffect(() => {
    if (scene !== "ending" || !code) return;
    let alive = true;
    QRCode.toDataURL(code, { margin: 1, width: 300, errorCorrectionLevel: "M" })
      .then((u) => alive && setQr(u))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [scene, code]);

  const cur = lines[idx];

  // ---------- 그리기 ----------
  const StatPanel = ({ delta }: { delta?: Partial<Stats> }) => (
    <div className="stats">
      {STATS.map((s) => {
        const d = delta?.[s.k] ?? 0;
        return (
          <div key={s.k} className="stat" title={s.hint}>
            <span className="slbl">
              {s.icon} {s.label}
            </span>
            <span className="strack">
              <span
                className="sfill"
                style={{ width: `${game.stats[s.k]}%`, background: s.color }}
              />
            </span>
            <span className="sval" data-testid={`stat-${s.k}`}>
              {game.stats[s.k]}
              {d !== 0 && (
                <em className={d > 0 ? "up" : "down"}>
                  {d > 0 ? `+${Math.round(d)}` : Math.round(d)}
                </em>
              )}
            </span>
          </div>
        );
      })}
      <div className="stat energy">
        <span className="slbl">🔋 기운</span>
        <span className="strack">
          <span className="sfill" style={{ width: `${game.energy}%` }} />
        </span>
        <span className="sval">{game.energy}</span>
      </div>
    </div>
  );

  return (
    <div className="haru">
      <main className="book">
        <header className="top">
          <span className="chip">
            {scene === "title"
              ? "AI 키우기"
              : scene === "ending"
                ? "결말"
                : `${scene === "event" ? (ev?.n ?? game.week) : game.week}주차`}
          </span>
          <h1>하루와 사라진 이름 · 도트 키우기</h1>
          {scene !== "title" && scene !== "ending" && week && (
            <span className="goal">
              이번 주 사건:{" "}
              {scene === "event" ? (ev?.title ?? "") : scene === "result" ? week.title : "???"}
            </span>
          )}
        </header>

        {scene === "title" && (
          <section className="scene center">
            <Dot stats={game.stats} mood="calm" size={200} />
            <p className="q">6주 동안 AI 도우미 '도트'의 첫 선생님이 되어 주세요</p>
            <p className="sub">
              무엇을 가르치느냐에 따라 도트는 전혀 다른 AI로 자랍니다. 그리고 도트가 어떤 AI가
              되느냐에 따라, 사라진 하루의 이름이 돌아올지도 달라집니다.
            </p>
            <div className="btnrow">
              <button className="btn" onClick={start} data-testid="start">
                처음부터 키우기
              </button>
              {saved && (
                <button className="btn ghost" onClick={resume}>
                  이어 하기 ({saved.week > WEEKS.length ? "결말" : `${saved.week}주차`})
                </button>
              )}
              <Link to="/haru/puzzle" className="btn ghost">
                분실물 표 퍼즐
              </Link>
            </div>
          </section>
        )}

        {scene === "brief" && week && (
          <section className="scene stage">
            <div className="dotside">
              <Dot stats={game.stats} mood={m} />
              <p className="dotsay">{briefLine(game.stats, game.energy, game.week)}</p>
            </div>
            <div className="panelside">
              <h2 className="wk">
                {game.week}주차 <small>/ 6주</small>
              </h2>
              <StatPanel />
              <p className="muted">
                능력치가 오르면 도트의 모습이 바뀌고, 사건 때 고를 수 있는 선택지가 늘어나요. 기운이
                20보다 낮으면 공부가 잘 안 돼요.
              </p>
              <button
                className="btn"
                onClick={() => setScene("schedule")}
                data-testid="to-schedule"
              >
                이번 주 일정 짜기
              </button>
            </div>
          </section>
        )}

        {scene === "schedule" && week && (
          <section className="scene stage">
            <div className="dotside small">
              <Dot stats={game.stats} mood={m} size={150} />
              <StatPanel />
            </div>
            <div className="panelside">
              <h2 className="wk">
                이번 주 도트에게 가르칠 것{" "}
                <small>
                  {picks.length} / {PICKS_PER_WEEK}
                </small>
              </h2>
              <div className="slots" aria-label="이번 주 일정">
                {Array.from({ length: PICKS_PER_WEEK }, (_, i) => {
                  const a = ACTIVITIES.find((x) => x.id === picks[i]);
                  return a ? (
                    <button
                      key={i}
                      className="slotchip on"
                      onClick={() => removePick(i)}
                      title="빼기"
                    >
                      {i + 1}. {a.icon} {a.title} ✕
                    </button>
                  ) : (
                    <span key={i} className="slotchip">
                      {i + 1}. 비어 있음
                    </span>
                  );
                })}
              </div>
              <div className="acts">
                {ACTIVITIES.map((a) => {
                  const count = picks.filter((x) => x === a.id).length;
                  return (
                    <button
                      key={a.id}
                      className={`act ${count ? "on" : ""} ${a.id === "scrape" ? "risky" : ""}`}
                      onClick={() => addPick(a.id)}
                      disabled={picks.length >= PICKS_PER_WEEK}
                      data-act={a.id}
                    >
                      {count > 0 && <span className="ord">×{count}</span>}
                      <span className="ai">{a.icon}</span>
                      <b>{a.title}</b>
                      <span className="ad">{a.desc}</span>
                      <span className="ag">
                        {STATS.filter((s) => a.gain[s.k]).map((s) => (
                          <i key={s.k} className={(a.gain[s.k] ?? 0) > 0 ? "up" : "down"}>
                            {s.label} {(a.gain[s.k] ?? 0) > 0 ? "+" : ""}
                            {a.gain[s.k]}
                          </i>
                        ))}
                        <i className={a.energy > 0 ? "up" : "down"}>
                          기운 {a.energy > 0 ? "+" : ""}
                          {a.energy}
                        </i>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="muted">
                주말이 지나면 기운이 {plannedEnergy}
                {plannedEnergy < 20
                  ? " — 너무 지쳐요! 다음 주 공부가 반만 남을 수 있어요."
                  : "이 남아요."}
              </p>
              <button
                className="btn"
                disabled={picks.length !== PICKS_PER_WEEK}
                onClick={spendWeek}
                data-testid="spend"
              >
                일주일 보내기
              </button>
            </div>
          </section>
        )}

        {scene === "result" && week && (
          <section className="scene stage">
            <div className="dotside small">
              <Dot stats={game.stats} mood={m} size={150} />
              <StatPanel />
            </div>
            <div className="panelside">
              <h2 className="wk">{game.week}주차를 보냈어요</h2>
              <div className="logs">
                {log.slice(0, shown).map((l, i) => (
                  <div key={i} className={`card ${l.tired ? "bad" : "ok"}`}>
                    <b>
                      {l.activity.icon} {l.activity.title}
                    </b>
                    <br />
                    {l.tired
                      ? "도트가 너무 지쳐서 반쯤 졸았다. 배운 게 반밖에 안 남았다."
                      : l.activity.result}
                  </div>
                ))}
              </div>
              {shown >= log.length && (
                <button className="btn" onClick={toEvent} data-testid="to-event">
                  ⚡ 사건 발생!
                </button>
              )}
            </div>
          </section>
        )}

        {scene === "event" && ev && !talking && (
          <section className="scene center">
            <p className="evtag">
              {ev.n}주차 사건 · {ev.theme}
            </p>
            <p className="q">{ev.title}</p>
            <div className="scenebox">
              {ev.scene.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
            <p className="q2">{ev.question}</p>
            <div className="choices">
              {ev.choices.map((c) => {
                const locked = isLocked(c, game.stats);
                const mine = picked?.id === c.id;
                return (
                  <button
                    key={c.id}
                    className={`choice ${locked ? "locked" : ""} ${mine ? "mine" : ""} ${picked && !mine ? "dim" : ""}`}
                    disabled={locked || !!picked}
                    onClick={() => pickChoice(c)}
                    data-choice={c.id}
                  >
                    <b>
                      {locked ? "🔒 " : ""}
                      {c.text}
                    </b>
                    {locked && <span className="lockhint">{c.lockedHint}</span>}
                  </button>
                );
              })}
            </div>
            {picked && (
              <>
                <div className="reveal">
                  <b>지킨 것</b> — {picked.keep}
                  <br />
                  <b>치른 것</b> — {picked.cost}
                  <div className="deltas">
                    {STATS.filter((s) => lastDelta[s.k]).map((s) => (
                      <i key={s.k} className={(lastDelta[s.k] ?? 0) > 0 ? "up" : "down"}>
                        {s.icon} {s.label} {(lastDelta[s.k] ?? 0) > 0 ? "+" : ""}
                        {lastDelta[s.k]}
                      </i>
                    ))}
                  </div>
                </div>
                <button className="btn" onClick={nextWeek} data-testid="next-week">
                  {game.week > WEEKS.length ? "결말 보기" : "다음 주로"}
                </button>
              </>
            )}
          </section>
        )}

        {scene === "ending" && (
          <section className="scene center">
            <p className="evtag">6주 뒤</p>
            <div className="endings">
              <div className="endcard">
                <Dot stats={game.stats} mood={mood(game.stats, 60)} size={170} />
                <p className="etitle" data-testid="ai-ending">
                  {ai.emoji} 도트는 「{ai.title}」{iga(ai.title)} 되었다
                </p>
                <p>{ai.text}</p>
              </div>
              <div className="endcard">
                <p className="etitle" data-testid="haru-ending">
                  🎨 {haru.title}
                </p>
                <p>{haru.text}</p>
                <StatPanel />
              </div>
            </div>

            <div className="pathbox">
              <p className="ptitle">우리가 걸어온 길</p>
              <div className="path">
                {WEEKS.map((w, i) => (
                  <div key={w.n} className="pcol">
                    <span className="pw">
                      {w.n}주 · {w.title}
                    </span>
                    {w.choices.map((c) => (
                      <span
                        key={c.id}
                        className={`pnode ${game.choices[i] === c.id ? "mine" : ""}`}
                      >
                        {c.text}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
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
                  선생님이 이 QR을 찍으면 반 친구들이 어떤 도트를 키웠는지 한 화면에 모여요.
                  이름이나 개인정보는 들어가지 않아요.
                </p>
                <code data-testid="code">{code}</code>
              </div>
            </div>
            <div className="btnrow">
              <button className="btn" onClick={() => window.print()}>
                기록 인쇄
              </button>
              <button className="btn ghost" onClick={start}>
                다시 키워 보기
              </button>
            </div>
          </section>
        )}

        <div className={`toast ${toast ? "on" : ""}`} role="status">
          {toast}
        </div>

        {talking && cur && (
          <button className="talk" onClick={next} data-testid="talk">
            <span className="face">{FACES[cur[0]] ?? "🙂"}</span>
            <span className="who">{cur[0] || "이야기"}</span>
            <span className="say">{cur[1]}</span>
            <span className="next">눌러서 계속 ▸</span>
          </button>
        )}
      </main>
    </div>
  );
}

/** 받침이 있으면 "이", 없으면 "가" */
function iga(word: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? "이" : "가";
}

function briefLine(s: Stats, energy: number, week: number) {
  if (energy < 20) return "선생님… 나 너무 졸려. 이번 주엔 좀 쉬게 해 주면 안 돼?";
  if (week === 1) return "뭐부터 배우면 돼? 난 아무것도 몰라서 다 궁금해!";
  if (s.smart >= 60 && s.privacy < 30)
    return "나 이제 학교에 있는 건 거의 다 알아! …근데 친구들이 나를 좀 피하는 것 같아.";
  if (s.fair < 25) return "다들 맞혔는데, 왜 몇몇 친구는 나한테 화가 났을까?";
  if (s.honest >= 50) return "모르는 건 모른다고 말했더니, 친구들이 더 많이 물어봐 줘!";
  if (s.trust >= 50) return "오늘 하루랑 같은 반 친구가 나한테 인사해 줬어!";
  return "이번 주엔 뭘 배워? 하루를 찾으려면 나도 더 자라야 해.";
}
