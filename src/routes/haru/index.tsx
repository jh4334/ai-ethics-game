import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { HARU_HEAD_LINKS } from "@/haru/head";
import { BG, CG, ENDING_ART, PORTRAIT } from "@/haru/raise/assets";
import { encodeRaise } from "@/haru/raise/code";
import {
  ACTIVITIES,
  AI_ENDINGS,
  HARU_ENDINGS,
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
import { addToGallery, loadGallery, type Gallery } from "@/haru/raise/gallery";
import { bgm, isMuted, setMuted, sfx, unlock } from "@/haru/raise/sound";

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
const TIMER_KEY = "haru-timer";
const DAYS = ["월", "수", "금"];

const PROLOGUE: Line[] = [
  ["", "새 학기 첫날, 학교에 AI 도우미 '도트'가 도착했다."],
  ["담당 선생님", "도트는 아직 아무것도 몰라. 6주 동안 네가 도트의 첫 선생님이 되어 줄래?"],
  ["도트", "안녕! 난 도트야. 지워진 문장 끝에 남는 점처럼 작지만… 뭐든 배울 수 있어."],
  ["", "그런데 그날 밤 00:17. 출석부에서 '하루'라는 아이의 이름이 사라졌다."],
  ["도트", "하루…? 나도 잘 모르겠어. 우리 같이 알아내자. 대신 나를 잘 가르쳐 줘."],
];

const GROWTH: { k: keyof Stats; t: number; label: string }[] = [
  { k: "smart", t: 50, label: "👓 안경" },
  { k: "fair", t: 45, label: "⚖️ 저울 배지" },
  { k: "privacy", t: 45, label: "🔒 자물쇠 목도리" },
  { k: "honest", t: 45, label: "💡 솔직한 불빛" },
  { k: "trust", t: 45, label: "✨ 친구 반딧불" },
];

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

/** 그림이 없거나 못 불러오면 대신 보여 줄 것을 받는 이미지 */
function Pic({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string | undefined;
  alt: string;
  className?: string | undefined;
  fallback?: ReactNode;
}) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <>{fallback ?? null}</>;
  return (
    <img src={src} alt={alt} className={className} onError={() => setBad(true)} draggable={false} />
  );
}

function RaiseDot() {
  const [game, setGame] = useState<GameState>(newGame);
  const [scene, setScene] = useState<Scene>("title");
  const [saved, setSaved] = useState<GameState | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [log, setLog] = useState<ActivityLog[]>([]);
  const [shown, setShown] = useState(0);
  const [evIdx, setEvIdx] = useState(0);
  const [evPhase, setEvPhase] = useState<"card" | "talk" | "choose">("card");
  const [picked, setPicked] = useState<Choice | null>(null);
  const [autoPicked, setAutoPicked] = useState(false);
  const [lastDelta, setLastDelta] = useState<Partial<Stats>>({});
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [team, setTeam] = useState<number | null>(null); // 짝 번호를 고르기 전에는 QR을 만들지 않는다
  const [qr, setQr] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [timerOn, setTimerOn] = useState(true);
  const [timeLeft, setTimeLeft] = useState(0);
  const [gallery, setGallery] = useState<Gallery>({ ai: [], haru: [] });
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [newEnding, setNewEnding] = useState(false);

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
    sfx("click");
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

  useEffect(() => {
    setSaved(load());
    setMutedState(isMuted());
    setGallery(loadGallery());
    try {
      setTimerOn(localStorage.getItem(TIMER_KEY) !== "0");
    } catch {
      /* 무시 */
    }
    return () => bgm("off");
  }, []);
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
    unlock();
    bgm("calm");
    const g = newGame();
    setGame(g);
    persist(g);
    setScene("brief");
    talk(PROLOGUE);
  };
  const resume = () => {
    if (!saved) return;
    unlock();
    bgm("calm");
    setGame(saved);
    setScene(saved.week > WEEKS.length ? "ending" : "brief");
  };

  const addPick = (id: string) => {
    if (picks.length >= PICKS_PER_WEEK) return;
    sfx("click");
    setPicks((p) => [...p, id]);
  };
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
  // 일정 실행 연출: 하루씩 넘기며 결과를 보여 준다
  useEffect(() => {
    if (scene !== "result" || shown >= log.length) return;
    const t = window.setTimeout(
      () => {
        const l = log[shown];
        if (l) sfx(l.outcome === "great" ? "great" : l.outcome === "tired" ? "fail" : "up");
        setShown((s) => s + 1);
      },
      shown === 0 ? 500 : 1500,
    );
    return () => window.clearTimeout(t);
  }, [scene, shown, log]);

  const toEvent = () => {
    if (!week) return;
    setPicked(null);
    setAutoPicked(false);
    setEvIdx(game.week - 1);
    setEvPhase("card");
    setScene("event");
    sfx("event");
    bgm("off");
  };
  const startEventTalk = () => {
    if (!ev) return;
    setEvPhase("talk");
    talk(
      ev.scene.map(
        (s) => (s.startsWith("하루:") ? ["하루-sad", s.slice(3).trim()] : ["", s]) as Line,
      ),
      () => {
        setEvPhase("choose");
        const timed = timerOn && ev.timer;
        setTimeLeft(timed ? (ev.timer ?? 0) : 0);
        bgm(timed ? "tense" : "calm");
      },
    );
  };

  const applyChoice = (c: Choice, auto = false) => {
    let g = choose(game, c.id);
    if (auto) g = { ...g, flags: [...g.flags, `auto${evIdx + 1}`] };
    setLastDelta(c.delta);
    setPicked(c);
    setAutoPicked(auto);
    setGame(g);
    persist(g);
    setTimeLeft(0);
    bgm("calm");
    const up = Object.values(c.delta).reduce((s, v) => s + (v ?? 0), 0);
    sfx(auto ? "fail" : up >= 0 ? "choose" : "down");
    if (c.memory) window.setTimeout(() => showToast(`📌 ${c.memory}`), 400);
  };
  const pickChoice = (c: Choice) => {
    if (picked) return;
    if (isLocked(c, game.stats)) {
      sfx("lock");
      return;
    }
    applyChoice(c);
  };

  // 디트로이트식 제한 시간
  useEffect(() => {
    if (scene !== "event" || evPhase !== "choose" || picked || timeLeft <= 0) return;
    const t = window.setTimeout(() => {
      const left = timeLeft - 1;
      if (left <= 5 && left > 0) sfx("tick");
      if (left <= 0 && ev?.timeout) {
        const c = ev.choices.find((x) => x.id === ev.timeout);
        if (c) applyChoice(c, true);
      }
      setTimeLeft(left);
    }, 1000);
    return () => window.clearTimeout(t);
    // applyChoice는 렌더마다 새로 만들어지지만 시간 흐름에는 영향이 없다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, evPhase, picked, timeLeft, ev]);

  const nextWeek = () => {
    setPicks([]);
    setPicked(null);
    setLastDelta({});
    if (game.week > WEEKS.length) {
      toEnding();
      return;
    }
    setScene("brief");
  };

  // ---------- 엔딩 ----------
  const ai = aiEnding(game.stats);
  const haru = haruEnding(game.flags);
  const toEnding = () => {
    const r = addToGallery(ai.id, haru.id);
    setGallery(r.gallery);
    setNewEnding(r.newAi || r.newHaru);
    setScene("ending");
    bgm("off");
    sfx("ending");
  };
  const code =
    done && team !== null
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

  // ---------- 그리기 도구 ----------
  const DotPortrait = ({
    md = m,
    size = 260,
    cls = "",
  }: {
    md?: typeof m;
    size?: number;
    cls?: string;
  }) => (
    <Pic
      src={PORTRAIT[`dot-${md}`]}
      alt={`도트`}
      className={`dotimg ${cls}`}
      fallback={<Dot stats={game.stats} mood={md} size={size} />}
    />
  );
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

  const bg =
    scene === "title"
      ? BG.title
      : scene === "event"
        ? (BG.week[evIdx] ?? BG.title)
        : scene === "ending"
          ? BG.ending
          : BG.room;

  const speaker = cur?.[0] ?? "";
  const speakerName = speaker.startsWith("하루") ? "하루" : speaker === "" ? "이야기" : speaker;
  const speakerPic = speaker === "도트" ? PORTRAIT[`dot-${m}`] : PORTRAIT[speaker];

  return (
    <div className="haru">
      <main className="book vn" style={{ backgroundImage: `url(${bg})` }}>
        <div className="vnshade" />
        <header className="top hud">
          <span className="chip">
            {scene === "title"
              ? "AI 키우기"
              : scene === "ending"
                ? "결말"
                : `${scene === "event" ? (ev?.n ?? game.week) : game.week}주차`}
          </span>
          <h1>하루와 사라진 이름</h1>
          <span className="goal">
            {scene !== "title" && scene !== "ending" && week
              ? `이번 주 사건: ${scene === "event" ? (ev?.title ?? "") : "???"}`
              : ""}
          </span>
          <button
            className="iconbtn"
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
            aria-label={muted ? "소리 켜기" : "소리 끄기"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <button className="iconbtn" onClick={() => setGalleryOpen(true)} aria-label="엔딩 갤러리">
            🏆 {gallery.ai.length}/{AI_ENDINGS.length}
          </button>
        </header>

        {/* ---------- 타이틀 ---------- */}
        {scene === "title" && (
          <section className="scene center titlescreen">
            <div className="bob">
              <DotPortrait md="happy" size={220} cls="big" />
            </div>
            <p className="logo">하루와 사라진 이름</p>
            <p className="tag">
              AI 도우미 도트를 6주 동안 키워 주세요. 무엇을 가르치느냐에 따라 도트도, 하루의 운명도
              달라집니다.
            </p>
            <div className="btnrow">
              <button className="btn" onClick={start} data-testid="start">
                처음부터 키우기
              </button>
              {saved && (
                <button className="btn ghost light" onClick={resume}>
                  이어 하기 ({saved.week > WEEKS.length ? "결말" : `${saved.week}주차`})
                </button>
              )}
              <button className="btn ghost light" onClick={() => setGalleryOpen(true)}>
                🏆 엔딩 갤러리
              </button>
            </div>
            <label className="opt-line">
              <input
                type="checkbox"
                checked={timerOn}
                onChange={(e) => {
                  setTimerOn(e.target.checked);
                  try {
                    localStorage.setItem(TIMER_KEY, e.target.checked ? "1" : "0");
                  } catch {
                    /* 무시 */
                  }
                }}
              />{" "}
              긴박한 사건에 제한 시간 켜기
            </label>
            <Link to="/haru/puzzle" className="tiny">
              분실물 표 퍼즐 따로 하기
            </Link>
          </section>
        )}

        {/* ---------- 주 시작 ---------- */}
        {scene === "brief" && week && (
          <section className="scene stage">
            <div className="dotside">
              <div className="bob">
                <DotPortrait />
              </div>
              <p className="dotsay">{briefLine(game.stats, game.energy, game.week)}</p>
              <div className="badges">
                {GROWTH.map((g) => (
                  <span key={g.k} className={`badge ${game.stats[g.k] >= g.t ? "on" : ""}`}>
                    {game.stats[g.k] >= g.t ? g.label : "？"}
                  </span>
                ))}
              </div>
            </div>
            <div className="panelside paper">
              <h2 className="wk">
                {game.week}주차 <small>/ 6주</small>
              </h2>
              <StatPanel />
              <p className="muted">
                능력치가 오르면 도트가 성장 배지를 얻고, 사건 때 고를 수 있는 선택지가 늘어나요.
                기운이 넉넉하면 대성공이 자주 나오고, 20보다 낮으면 졸아요.
              </p>
              <button
                className="btn"
                onClick={() => {
                  sfx("click");
                  setScene("schedule");
                }}
                data-testid="to-schedule"
              >
                이번 주 일정 짜기
              </button>
            </div>
          </section>
        )}

        {/* ---------- 일정 짜기 ---------- */}
        {scene === "schedule" && week && (
          <section className="scene stage">
            <div className="dotside small">
              <DotPortrait size={150} cls="mid" />
              <div className="paper pad">
                <StatPanel />
              </div>
            </div>
            <div className="panelside paper">
              <h2 className="wk">
                이번 주 도트에게 가르칠 것{" "}
                <small>
                  {picks.length} / {PICKS_PER_WEEK}
                </small>
              </h2>
              <div className="slots" aria-label="이번 주 일정">
                {DAYS.map((day, i) => {
                  const a = ACTIVITIES.find((x) => x.id === picks[i]);
                  return a ? (
                    <button
                      key={i}
                      className="slotchip on"
                      onClick={() => removePick(i)}
                      title="빼기"
                    >
                      {day} · {a.icon} {a.title} ✕
                    </button>
                  ) : (
                    <span key={i} className="slotchip">
                      {day} · 비어 있음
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
                일정을 마치면 기운이 {plannedEnergy}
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
                일주일 보내기 ▶
              </button>
            </div>
          </section>
        )}

        {/* ---------- 일정 실행 연출 ---------- */}
        {scene === "result" && week && (
          <section className="scene center">
            <p className="evtag">{game.week}주차 일정</p>
            <div className="days">
              {log.map((l, i) => {
                const open = i < shown;
                return (
                  <div key={i} className={`daycard ${open ? "open" : ""} ${open ? l.outcome : ""}`}>
                    <span className="dname">{DAYS[i]}요일</span>
                    {open ? (
                      <>
                        <span className="dicon">{l.activity.icon}</span>
                        <b>{l.activity.title}</b>
                        <span className={`stamp ${l.outcome}`}>
                          {l.outcome === "great"
                            ? "대성공!"
                            : l.outcome === "tired"
                              ? "꾸벅…"
                              : "완료"}
                        </span>
                        <span className="dtext">
                          {l.outcome === "tired"
                            ? "도트가 너무 지쳐서 반쯤 졸았다."
                            : l.outcome === "great"
                              ? `${l.activity.result} 평소보다 훨씬 잘했다!`
                              : l.activity.result}
                        </span>
                        <span className="floats">
                          {STATS.filter((s) => l.delta[s.k]).map((s, j) => (
                            <i
                              key={s.k}
                              className={(l.delta[s.k] ?? 0) > 0 ? "up" : "down"}
                              style={{ animationDelay: `${j * 0.15}s` }}
                            >
                              {s.icon} {(l.delta[s.k] ?? 0) > 0 ? "+" : ""}
                              {Math.round(l.delta[s.k] ?? 0)}
                            </i>
                          ))}
                        </span>
                      </>
                    ) : (
                      <span className="dwait">
                        <DotPortrait size={90} cls="tiny" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            {shown >= log.length && (
              <div className="paper pad wide">
                <StatPanel />
              </div>
            )}
            {shown >= log.length && (
              <button className="btn danger" onClick={toEvent} data-testid="to-event">
                ⚡ 사건 발생!
              </button>
            )}
          </section>
        )}

        {/* ---------- 사건 ---------- */}
        {scene === "event" && ev && (
          <section className="scene eventscene">
            <Pic src={CG[evIdx]} alt={`${ev.title} 장면`} className="cg" />
            {evPhase === "card" && (
              <button className="evcard" onClick={startEventTalk} data-testid="ev-card">
                <span className="evtag">
                  {ev.n}주차 사건 · {ev.theme}
                </span>
                <span className="evtitle">{ev.title}</span>
                <span className="next">눌러서 시작 ▸</span>
              </button>
            )}
            {evPhase === "choose" && (
              <div className="choosebox">
                <p className="q2">{ev.question}</p>
                {timeLeft > 0 && !picked && (
                  <div className="timer" aria-label={`남은 시간 ${timeLeft}초`}>
                    <span style={{ width: `${(timeLeft / (ev.timer ?? 1)) * 100}%` }} />
                    <b>{timeLeft}</b>
                  </div>
                )}
                <div className="choices">
                  {ev.choices.map((c) => {
                    const locked = isLocked(c, game.stats);
                    const mine = picked?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        className={`choice ${locked ? "locked" : ""} ${mine ? "mine" : ""} ${picked && !mine ? "dim" : ""}`}
                        disabled={!!picked}
                        aria-disabled={locked}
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
                      {autoPicked && <p className="auto">⏰ {ev.timeoutText}</p>}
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
                      {game.week > WEEKS.length ? "결말 보기" : "다음 주로 ▶"}
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        )}

        {/* ---------- 결말 ---------- */}
        {scene === "ending" && (
          <section className="scene center endscene">
            <p className="evtag">6주 뒤 {newEnding && <b className="newbadge">새 엔딩!</b>}</p>
            <div className="endings">
              <div className="endcard">
                <Pic
                  src={ENDING_ART[ai.id]}
                  alt={ai.title}
                  className="endart"
                  fallback={<Dot stats={game.stats} mood={mood(game.stats, 60)} size={170} />}
                />
                <p className="etitle" data-testid="ai-ending">
                  {ai.emoji} 도트는 「{ai.title}」{iga(ai.title)} 되었다
                </p>
                <p>{ai.text}</p>
              </div>
              <div className="endcard">
                <Pic
                  src={PORTRAIT[haru.id === "home" ? "하루-smile" : "하루-sad"]}
                  alt="하루"
                  className="haruimg"
                />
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
              {qr && code ? (
                <img src={qr} alt="선생님 화면에 보여 줄 결과 QR" data-testid="qr" />
              ) : (
                <div className="qrwait">짝 번호를 고르면 QR이 나와요</div>
              )}
              <div>
                <p style={{ margin: "0 0 8px", fontWeight: "bold" }}>
                  선생님 화면에 우리 결과 보내기
                </p>
                <label>
                  우리 짝 번호{" "}
                  <select
                    value={team ?? ""}
                    onChange={(e) => setTeam(e.target.value ? Number(e.target.value) : null)}
                    data-testid="team"
                  >
                    <option value="">번호 고르기</option>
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
              <button className="btn" onClick={() => setGalleryOpen(true)}>
                🏆 엔딩 갤러리
              </button>
              <button className="btn ghost light" onClick={() => window.print()}>
                기록 인쇄
              </button>
              <button className="btn ghost light" onClick={start}>
                다시 키워 보기
              </button>
            </div>
          </section>
        )}

        {/* ---------- 엔딩 갤러리 ---------- */}
        {galleryOpen && (
          <div className="overlay" role="dialog" aria-label="엔딩 갤러리">
            <div className="gallery paper">
              <header>
                <h2>
                  🏆 엔딩 갤러리{" "}
                  <small>
                    도트 {gallery.ai.length}/{AI_ENDINGS.length} · 하루 {gallery.haru.length}/
                    {HARU_ENDINGS.length}
                  </small>
                </h2>
                <button
                  className="iconbtn dark"
                  onClick={() => setGalleryOpen(false)}
                  aria-label="닫기"
                >
                  ✕
                </button>
              </header>
              <div className="ggrid">
                {AI_ENDINGS.map((e) => {
                  const seen = gallery.ai.includes(e.id);
                  return (
                    <div key={e.id} className={`gcard ${seen ? "seen" : ""}`}>
                      {seen ? (
                        <Pic
                          src={ENDING_ART[e.id]}
                          alt={e.title}
                          className="gart"
                          fallback={<span className="gq">{e.emoji}</span>}
                        />
                      ) : (
                        <span className="gq">?</span>
                      )}
                      <b>{seen ? `${e.emoji} ${e.title}` : "아직 못 본 엔딩"}</b>
                    </div>
                  );
                })}
              </div>
              <div className="hlist">
                {HARU_ENDINGS.map((e) => (
                  <span key={e.id} className={`hitem ${gallery.haru.includes(e.id) ? "seen" : ""}`}>
                    {gallery.haru.includes(e.id) ? `🎨 ${e.title}` : "🎨 ???"}
                  </span>
                ))}
              </div>
              <p className="muted">다른 걸 가르치거나 다른 선택을 하면 새 엔딩을 만날 수 있어요.</p>
            </div>
          </div>
        )}

        <div className={`toast ${toast ? "on" : ""}`} role="status">
          {toast}
        </div>

        {talking && cur && (
          <button className="talk vntalk" onClick={next} data-testid="talk">
            {speakerPic && <Pic src={speakerPic} alt={speakerName} className="tportrait" />}
            <span className="face">
              {speaker === "" ? "📖" : speaker === "도트" ? <span className="dot" /> : "🙂"}
            </span>
            <span className="who">{speakerName}</span>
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
