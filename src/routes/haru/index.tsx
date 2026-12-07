import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";

import { Cine } from "@/haru/cine/Cine";
import { HARU_HEAD_LINKS } from "@/haru/head";
import { BG, CG, ENDING_ART, PORTRAIT } from "@/haru/raise/assets";
import { encodeRaise } from "@/haru/raise/code";
import { AI_ENDINGS, HARU_ENDINGS, WEEKS, type Choice } from "@/haru/raise/data";
import { DotBody, Duel, Look } from "@/haru/raise/Duel";
import { aiEnding, choose, haruEnding, newGame, type GameState } from "@/haru/raise/engine";
import { Flow } from "@/haru/raise/Flow";
import { addToGallery, loadGallery, type Gallery } from "@/haru/raise/gallery";
import { Pic } from "@/haru/raise/Pic";
import { bgm, isMuted, setMuted, sfx, unlock } from "@/haru/raise/sound";
import {
  addSeen,
  finishVisit,
  finishWeek1,
  HEART_START,
  pendingVisit,
  VISITS,
  visitFor,
  WEEK1,
  type ClueId,
  type Opt,
} from "@/haru/raise/story";

export const Route = createFileRoute("/haru/")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름" }],
    links: HARU_HEAD_LINKS,
  }),
  component: RaiseDot,
});

type Scene =
  "title" | "prologue" | "event" | "look" | "duel" | "flow" | "visit" | "cine" | "ending";
type Line = [who: string, say: string];

const SAVE = "haru-story-v1";

const PROLOGUE: Line[] = [
  ["", "어느 날 아침, 출석부 17번 칸이 비어 있었다. 지운 사람은 아무도 없었다."],
  ["", "이 이야기는 그보다 몇 주 앞, AI 도우미 '도트'가 학교에 온 날부터 시작한다."],
  ["담당 선생님", "도트는 아직 아무것도 몰라. 도트가 갈림길에 설 때마다 네가 곁에서 정해 줄래?"],
  ["도트", "안녕! 난 도트야. 네 한마디 한마디를 기억하고 배울게."],
];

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
  const [evIdx, setEvIdx] = useState(0);
  const [evPhase, setEvPhase] = useState<"card" | "talk">("card");
  const [team, setTeam] = useState<number | null>(null); // 짝 번호를 고르기 전에는 QR을 만들지 않는다
  const [qr, setQr] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [gallery, setGallery] = useState<Gallery>({ ai: [], haru: [] });
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [newEnding, setNewEnding] = useState(false);
  const [clues, setClues] = useState<ClueId[]>([]);
  const [seen, setSeen] = useState<string[]>([]);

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

  useEffect(() => {
    setSaved(load());
    setMutedState(isMuted());
    setGallery(loadGallery());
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
  const face = game.stats.trust < 35 ? "worried" : "happy";
  const visit = pendingVisit(game);

  // ---------- 흐름 ----------
  const start = () => {
    unlock();
    bgm("calm");
    const g = newGame();
    setGame(g);
    persist(g);
    setScene("prologue");
    talk(PROLOGUE, () => toEvent(g));
  };
  const resume = () => {
    if (!saved) return;
    unlock();
    bgm("calm");
    setGame(saved);
    if (saved.week > WEEKS.length) setScene("ending");
    else enterWeek(saved);
  };

  /** 한 주를 시작한다. 지난 선택 때문에 찾아온 사람이 있으면 먼저 만난다. */
  const enterWeek = (g: GameState) => {
    if (pendingVisit(g)) setScene("visit");
    else toEvent(g);
  };
  const toEvent = (g: GameState) => {
    setEvIdx(g.week - 1);
    setEvPhase("card");
    setScene("event");
    sfx("event");
    bgm("off");
  };
  const startEventTalk = () => {
    if (!ev) return;
    if (evIdx > 0) {
      sfx("click");
      setScene("cine");
      return;
    }
    // 1주차는 단서를 찾고 마주 보며 고른다
    setEvPhase("talk");
    talk([["", ev.scene[0] ?? ""]], () => {
      setClues([]);
      setScene("look");
      bgm("calm");
    });
  };

  const pickInCine = (id: Choice["id"]) => {
    const g = choose(game, id);
    setGame(g);
    persist(g);
  };

  const endDuel = ({ opt, heart, path }: { opt: Opt; heart: number; path: string[] }) => {
    if (!opt.choice) return;
    const g = finishWeek1(game, opt.choice, heart, path, clues);
    setGame(g);
    persist(g);
    setSeen(addSeen([...path, `visit:${visitFor(opt.choice, heart)}`]));
    setScene("flow");
    bgm("calm");
  };
  const endVisit = ({ opt }: { opt: Opt }) => {
    if (!visit) return;
    const g = finishVisit(game, visit, opt);
    setGame(g);
    persist(g);
    toEvent(g);
  };

  const nextWeek = () => {
    setMutedState(isMuted()); // 장면 안에서 소리를 껐을 수 있다
    if (game.week > WEEKS.length) {
      toEnding();
      return;
    }
    enterWeek(game);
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

  const bg =
    scene === "title"
      ? BG.title
      : scene === "event"
        ? (BG.week[evIdx] ?? BG.title)
        : scene === "ending"
          ? BG.ending
          : scene === "look" || scene === "duel" || (scene === "visit" && visit === "rumor")
            ? BG.week[0]
            : BG.room;
  const hudWeek = scene === "event" ? (ev?.n ?? game.week) : scene === "flow" ? 1 : game.week;
  const hudEvent =
    scene === "event" || scene === "look" || scene === "duel"
      ? (ev?.title ?? "")
      : scene === "flow"
        ? (WEEKS[0]?.title ?? "")
        : scene === "visit" && visit
          ? VISITS[visit].title
          : "???";
  const firstChoice = WEEKS[0]?.choices.find((c) => c.id === game.choices[0]);

  const speaker = cur?.[0] ?? "";
  const speakerName = speaker.startsWith("하루") ? "하루" : speaker === "" ? "이야기" : speaker;
  const speakerPic = speaker === "도트" ? PORTRAIT[`dot-${face}`] : PORTRAIT[speaker];

  return (
    <div className="haru">
      <main className="book vn" style={{ backgroundImage: `url(${bg})` }}>
        <div className="vnshade" />
        <header className="top hud">
          <span className="chip">
            {scene === "title" ? "선택 이야기" : scene === "ending" ? "결말" : `${hudWeek}주차`}
          </span>
          <h1>하루와 사라진 이름</h1>
          <span className="goal">
            {scene !== "title" && scene !== "ending" && week ? `이번 주 사건: ${hudEvent}` : ""}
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
              <DotBody face="happy" className="titledot" />
            </div>
            <p className="logo">하루와 사라진 이름</p>
            <p className="tag">
              네 한마디에 AI 도우미 도트와 사라진 아이 하루의 이야기가 갈라집니다.
            </p>
            <div className="btnrow">
              <button className="btn" onClick={start} data-testid="start">
                이야기 시작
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
            <Link to="/haru/puzzle" className="tiny">
              분실물 표 퍼즐 따로 하기
            </Link>
          </section>
        )}

        {/* ---------- 1주차: 단서 찾기 → 대면 → 흐름도 ---------- */}
        {scene === "look" && (
          <Look
            onDone={(c) => {
              setClues(c);
              setScene("duel");
            }}
          />
        )}
        {scene === "duel" && (
          <Duel nodes={WEEK1} start="first" heart={HEART_START} clues={clues} onDone={endDuel} />
        )}
        {scene === "flow" && game.duel && firstChoice && (
          <section className="scene fullscene flowscene">
            <h2>우리가 지나온 길</h2>
            <Flow
              path={[...game.duel.path, `visit:${visitFor(firstChoice.id, game.duel.heart)}`]}
              seen={seen}
            />
            <div className="flowfoot">
              <p>
                <b>지킨 것</b> {firstChoice.keep}
                <br />
                <b>치른 것</b> {firstChoice.cost}
              </p>
              <button className="btn" onClick={nextWeek} data-testid="next-week">
                다음 주로 ▶
              </button>
            </div>
          </section>
        )}

        {/* ---------- 지난 선택 때문에 찾아온 일 ---------- */}
        {scene === "visit" && visit && (
          <Duel
            nodes={{ [visit]: VISITS[visit].node }}
            start={visit}
            heart={game.duel?.heart ?? HEART_START}
            clues={[]}
            onDone={endVisit}
          />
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
          </section>
        )}

        {/* ---------- 2~6주차 장면 ---------- */}
        {scene === "cine" && (
          <Cine
            key={evIdx}
            week={evIdx + 1}
            ctx={{
              choices: game.choices,
              flags: game.flags,
              heart: game.duel?.heart ?? HEART_START,
            }}
            nextLabel={evIdx + 1 >= WEEKS.length ? "결말 보기" : "다음 주로 ▶"}
            onPick={pickInCine}
            onNext={nextWeek}
          />
        )}

        {/* ---------- 결말 ---------- */}
        {scene === "ending" && (
          <section className="scene center endscene">
            <p className="evtag">6주 뒤 {newEnding && <b className="newbadge">새 엔딩!</b>}</p>
            <div className="endings">
              <div className="endcard">
                <Pic src={ENDING_ART[ai.id]} alt={ai.title} className="endart" />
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
                  선생님이 이 QR을 찍으면 반 친구들이 어떤 길을 골랐는지 한 화면에 모여요. 이름이나
                  개인정보는 들어가지 않아요.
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
                다른 길로 다시 하기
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
              <p className="muted">다른 말을 고르면 새 엔딩을 만날 수 있어요.</p>
            </div>
          </div>
        )}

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
