import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type PointerEvent,
} from "react";

import { bgm, sfx } from "@/haru/raise/sound";
import type { Phase } from "./Cine";
import { Hold } from "./Hold";
import { chat, guests, why, type Ctx, type Cut, type HaruFace, type Id } from "./scenes";

/** 주차마다 다른 무대. 대사와 갈림길은 Cine이 맡고, 여기서는 보이는 것과 직접 해 보는 부분만 그린다. */
type ViewProps = {
  phase: Phase;
  line: number;
  cut: Cut | undefined;
  pick: Id | null;
  ctx: Ctx;
  press: (p: number) => void;
  onPlayed: () => void;
};

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const deciding = (p: Phase) => p === "choose" || p === "slam";

function Haru({ face }: { face: HaruFace | undefined }) {
  if (!face) return null;
  return (
    <div className="st-person awake">
      <img key={face} src={`/haru/haru_${face}.webp`} alt="하루" draggable={false} />
    </div>
  );
}

function Stamp({ tone, on }: { tone: "yes" | "no"; on: boolean }) {
  return (
    <div className={`st-stamp ${tone} ${on ? "in" : ""}`} aria-hidden="true">
      <span className="grip" />
      <span className="base" />
    </div>
  );
}

// ---------- 2주차: 도트의 눈에는 표만 또렷하고 사람은 그림자다 ----------
function StampView({ phase, cut, pick, ctx, press, onPlayed }: ViewProps) {
  const [list] = useState(() => guests(ctx));
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false); // 판독이 끝났는가
  const [stamped, setStamped] = useState(false);
  const timer = useRef(0);
  const g = list[i] ?? list[0]!;
  const isHaru = i === list.length - 1;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (phase !== "play") return;
    sfx("scan");
    if (isHaru) bgm("off");
    const t = window.setTimeout(
      () => {
        setReady(true);
        if (isHaru) {
          sfx("fail");
          onPlayed();
        }
      },
      isHaru ? 3200 : 1100,
    );
    return () => window.clearTimeout(t);
  }, [phase, i, isHaru, onPlayed]);

  const admit = () => {
    sfx("stamp");
    setStamped(true);
    timer.current = window.setTimeout(() => {
      setStamped(false);
      setReady(false);
      setI((n) => n + 1);
    }, 950);
  };
  const ticket = phase === "play" || phase === "plea" || deciding(phase);
  const gone = phase === "after" && pick === "b";
  const eye = ticket || gone;
  const hit = stamped || phase === "slam";

  return (
    <div className={`st-layer ${eye ? "doteye" : ""} ${hit ? "hit" : ""}`}>
      <div className={`st-bg festival ${phase === "intro" ? "push" : ""}`} />
      {eye && <div className="st-lines" aria-hidden="true" />}
      {eye && (
        <div key={i} className={`st-person ${gone ? "leaving" : ""}`} aria-hidden="true">
          <img className="shade" src={g.img} alt="" draggable={false} />
          {isHaru && <img className="face" src={g.img} alt="" draggable={false} />}
        </div>
      )}
      <Haru face={cut?.haru ?? (phase === "choose2" ? "wary" : undefined)} />
      {ticket && (
        <>
          <div className="st-hud left">
            <span>확신</span>
            <Confidence key={i} to={g.sure} wobble={isHaru} settled={ready} />
            <small>60%보다 낮으면 입장 거부</small>
          </div>
          <div key={`t${i}`} className={`st-ticket ${isHaru ? "hand" : ""} ${ready ? "read" : ""}`}>
            <small>반딧불 축제 입장표</small>
            <p aria-label={`이름 ${g.name}`}>
              {[...g.name].map((c, k) => (
                <i key={k}>{c}</i>
              ))}
            </p>
            <Guess tries={g.tries} result={g.result} settled={ready} />
            <span className="scanbar" aria-hidden="true" />
            {hit && (
              <strong className={`mark ${isHaru ? "no" : "yes"}`}>
                {isHaru ? "입장 거부" : "입장"}
              </strong>
            )}
          </div>
          <Stamp tone={isHaru ? "no" : "yes"} on={ready} />
        </>
      )}
      {phase === "choose" && <div className="st-eyes" aria-hidden="true" />}
      {phase === "play" && !isHaru && (
        <div className="st-playbar">
          <Hold
            key={i}
            label="입장 도장"
            hint={i === 0 ? "꾹 누르고 있으면 찍혀요" : "꾹"}
            tone="yes"
            ms={650}
            disabled={!ready || stamped}
            onPress={press}
            onDone={admit}
          />
        </div>
      )}
    </div>
  );
}

/** 확신 숫자. 하루의 표에서는 오르내리며 헤매다가 멈춘다. */
function Confidence({ to, wobble, settled }: { to: number; wobble: boolean; settled: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (settled) return;
    let i = 0;
    const t = window.setInterval(() => {
      i++;
      setN(wobble ? Math.round(36 + 21 * Math.sin(i * 0.9)) : Math.min(to, i * 9));
    }, 90);
    return () => window.clearInterval(t);
  }, [settled, to, wobble]);
  const v = settled ? to : n;
  return <b className={v < 60 ? "low" : ""}>{v}%</b>;
}

function Guess({ tries, result, settled }: { tries: string[]; result: string; settled: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (settled) return;
    const t = window.setInterval(() => setI((x) => x + 1), 420);
    return () => window.clearInterval(t);
  }, [settled]);
  return (
    <span className={`guess ${settled ? "set" : ""}`}>
      {settled ? result : (tries[i % tries.length] ?? "읽는 중")}
    </span>
  );
}

// ---------- 3주차: 불빛을 비추면 물감 아래 연필 선이 보인다 ----------
const MARKS = [
  { id: "wing", x: 30, y: 53, text: "날개는 세 번 다시 그림" },
  { id: "memo", x: 70, y: 22, text: "여기는 더 밝게!" },
  { id: "sign", x: 78, y: 86, text: "✎17 하루" },
];

function PosterView({ phase, cut, pick, onPlayed }: ViewProps) {
  const [lamp, setLamp] = useState({ x: 50, y: 60 });
  const [found, setFound] = useState<string[]>([]);
  const all = found.length === MARKS.length;
  const lit = phase === "play";

  useEffect(() => {
    if (!lit || !all) return;
    const t = window.setTimeout(onPlayed, 1600);
    return () => window.clearTimeout(t);
  }, [lit, all, onPlayed]);

  const shine = (x: number, y: number) => {
    if (!lit) return;
    setLamp({ x, y });
    const hit = MARKS.find(
      (m) => !found.includes(m.id) && Math.hypot(m.x - x, (m.y - y) * 0.75) < 9,
    );
    if (!hit) return;
    sfx("up");
    setFound((f) => (f.includes(hit.id) ? f : [...f, hit.id]));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    shine(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  };
  const plate =
    pick === "a"
      ? "밑그림 하루 · 밤하늘 도트 · 인쇄 민서, 지우"
      : pick === "b"
        ? "만든 이: AI"
        : pick === "c"
          ? "주인에게 묻는 중"
          : "만든 이:";

  return (
    <div className={`st-layer ${phase === "slam" ? "hit" : ""}`}>
      <div className="st-bg hall" />
      <div className={`ps-frame ${cut?.haru ? "aside" : ""}`}>
        <div
          className={`ps-art ${lit ? "lit" : ""} ${pick === "c" ? "empty" : ""}`}
          style={vars({ "--x": `${lamp.x}%`, "--y": `${lamp.y}%` })}
          onPointerMove={move}
          onPointerDown={move}
        >
          <div className="ps-paint" />
          <div className="ps-pencil" />
          {MARKS.map((m) => {
            const on = found.includes(m.id);
            return (
              <button
                key={m.id}
                className={`ps-mark ${m.id} ${on ? "on" : ""}`}
                style={{ left: `${m.x}%`, top: `${m.y}%` }}
                disabled={!lit}
                onFocus={() => shine(m.x, m.y)}
                aria-label={on ? m.text : "희미한 연필 자국"}
                data-mark={m.id}
              >
                {m.text}
              </button>
            );
          })}
          {deciding(phase) && (
            <img
              className="ps-ghost"
              src="/haru/haru_hurt.webp"
              alt="유리에 비친 하루"
              draggable={false}
            />
          )}
          {(phase === "choose" || pick === "b") && (
            <span className={`ps-sticker ${pick === "b" ? "stuck" : ""}`}>AI가 만들었어요</span>
          )}
        </div>
        <p className="ps-plate">{plate}</p>
      </div>
      <Haru face={cut?.haru} />
      {lit && (
        <p className="st-playbar note" role="status">
          {all
            ? "물감 아래에 다른 사람의 손이 있었다."
            : `포스터를 문질러 불빛을 비춰 보세요 · 연필 자국 ${found.length}/${MARKS.length}`}
        </p>
      )}
    </div>
  );
}

// ---------- 4주차: 몰래 지우면 하루가 쓴 말까지 지워진다 ----------
function ChatView({ phase, cut, line, pick, ctx, onPlayed }: ViewProps) {
  const [msgs] = useState(() => chat(ctx));
  const [heard, setHeard] = useState(false);
  const [shown, setShown] = useState(1);
  const body = useRef<HTMLDivElement>(null);

  // 음성을 들은 뒤 친구들의 말이 하나씩 올라오고, 하루의 말은 맨 마지막에 온다
  useEffect(() => {
    if (!heard || phase !== "play") return;
    const t = window.setTimeout(
      () => {
        if (shown >= msgs.length - 1) {
          onPlayed();
          return;
        }
        sfx("click");
        setShown(shown + 1);
      },
      shown === 1 ? 3000 : 1500,
    );
    return () => window.clearTimeout(t);
  }, [heard, phase, shown, msgs.length, onPlayed]);

  let visible = msgs.length;
  if (phase === "intro") visible = line > 0 ? 1 : 0;
  else if (phase === "play" || (phase === "plea" && line === 0)) visible = shown;
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [visible, pick, phase]); // 갈림길에서 칸이 좁아져도 하루의 말이 보이게

  return (
    <div className={`st-layer ${phase === "slam" ? "hit" : ""}`}>
      <div className="st-bg studio" />
      <div className={`ch-phone ${cut?.haru ? "aside" : ""}`}>
        <header>{pick === "b" ? "하루" : "5학년 2반 단체방"}</header>
        <div className="ch-body" ref={body}>
          {pick === "b" ? (
            <div className="ch-msg notice">
              <small>도트</small>
              <span>네 목소리로 된 가짜 파일이 돌고 있어. 내가 만든 거야. 미안해.</span>
            </div>
          ) : (
            msgs.slice(0, visible).map((m, i) => (
              <div
                key={i}
                className={`ch-msg ${m.who === "하루" ? "fromharu" : ""} ${pick === "c" ? "wiped" : ""}`}
                style={vars({ "--i": i })}
              >
                {pick === "c" ? (
                  <span>삭제된 메시지입니다</span>
                ) : (
                  <>
                    <small>{m.who}</small>
                    {m.voice ? (
                      <button
                        className={`ch-voice ${heard && phase === "play" && shown === 1 ? "on" : ""}`}
                        disabled={phase !== "play" || heard}
                        onClick={() => {
                          sfx("voice");
                          setHeard(true);
                        }}
                        data-testid="voice"
                      >
                        <i>▶</i>
                        <span className="wave" aria-hidden="true">
                          {Array.from({ length: 16 }, (_, k) => (
                            <u key={k} style={vars({ "--h": 25 + ((k * 37) % 70), "--k": k })} />
                          ))}
                        </span>
                        <b>{heard ? "“나 이제 학교 안 나가.”" : m.say}</b>
                      </button>
                    ) : (
                      <span>{m.say}</span>
                    )}
                  </>
                )}
              </div>
            ))
          )}
          {pick === "a" && (
            <div className="ch-msg notice">
              <small>도트</small>
              <span>제가 만든 가짜 목소리예요. 하루가 한 말이 아니에요.</span>
            </div>
          )}
        </div>
      </div>
      <Haru face={cut?.haru} />
      {phase === "play" && (
        <p className="st-playbar note" role="status">
          {heard ? "하루 목소리인데, 이상하게 또박또박하다." : "음성 파일을 눌러 들어 보세요"}
        </p>
      )}
    </div>
  );
}

// ---------- 5주차: 아무도 누르지 않았는데 도장이 찍힌다 ----------
const ROWS = [
  { n: 15, name: "지우" },
  { n: 16, name: "민서" },
  { n: 17, name: "하루" },
  { n: 18, name: "서준" },
];

function AutoView({ phase, pick, ctx, press, onPlayed }: ViewProps) {
  const [erased, setErased] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (phase !== "play") return;
    bgm("off");
    let raf = 0;
    let wait = 0;
    let p = -0.3; // 잠깐 멈춰 있다가 혼자 움직이기 시작한다
    let prev = performance.now();
    let beat = 0;
    const tick = (now: number) => {
      p += Math.min(50, Math.max(0, now - prev)) / 4200;
      prev = now;
      if (p >= 1) {
        press(0);
        sfx("stamp");
        setErased(true);
        wait = window.setTimeout(onPlayed, 1900);
        return;
      }
      if (now - beat > 1000) {
        beat = now;
        sfx("tick");
      }
      press(Math.max(0, p));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(wait);
      press(0);
    };
  }, [phase, press, onPlayed]);

  const book = phase === "play" || phase === "plea" || deciding(phase);
  const night = book || pick === "b";
  const hit = (phase === "play" && erased) || phase === "slam";
  return (
    <div className={`st-layer ${night ? "doteye" : ""} ${hit ? "hit" : ""}`}>
      <div className="st-bg room" />
      {night && <div className="st-lines" aria-hidden="true" />}
      {book && (
        <>
          <div className="st-hud left steady">
            <span>{phase === "play" ? "되감은 시각" : "도트의 확신"}</span>
            {phase === "play" && <b>00:17</b>}
            {(phase === "plea" || phase === "choose") && <b data-sure>41%</b>}
            {phase === "slam" && <b>99%</b>}
          </div>
          <div className="st-hud right steady">
            <span>확인한 사람</span>
            <b className="low">0명</b>
          </div>
          <div className="au-book">
            <small>출석부 자동 정리</small>
            <ol>
              {ROWS.map((r) => (
                <li key={r.n} className={r.n === 17 ? `target ${erased ? "gone" : ""}` : ""}>
                  <span>{r.n}</span>
                  <b>{r.name}</b>
                  <em>{r.n === 17 ? why(ctx).status : "입장"}</em>
                  {r.n === 17 && erased && <strong className="mark no">오지 않음</strong>}
                </li>
              ))}
            </ol>
          </div>
          {phase === "play" && <Stamp tone="no" on={!erased} />}
        </>
      )}
      {phase === "play" && (
        <div className="st-playbar">
          <button
            className="st-hold no"
            onClick={() => {
              sfx("lock");
              setTouched(true);
            }}
            data-testid="auto"
          >
            <b>자동 정리</b>
            <small>
              {erased
                ? "끝"
                : touched
                  ? "손이 닿지 않는다. 이미 지나간 밤이다"
                  : "누르는 사람: 없음"}
            </small>
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- 6주차: 공개를 누르면 반딧불이 모두 눈이 된다 ----------
const EYES = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 37 + 4) % 97,
  y: 10 + ((i * 53) % 64),
  s: 0.7 + ((i * 7) % 5) / 6,
})).filter((e) => Math.abs(e.x - 50) > 17);

function WhiteView({ phase, cut }: ViewProps) {
  const face = cut?.haru ?? (phase === "choose" ? "wary" : phase === "slam" ? "hurt" : undefined);
  return (
    <div className={`st-layer ${phase === "slam" ? "hit" : ""}`}>
      <div className="st-bg white" />
      {deciding(phase) && (
        <div className="wh-dark" aria-hidden="true">
          {EYES.map((e, i) => (
            <i
              key={i}
              style={vars({ left: `${e.x}%`, top: `${e.y}%`, "--s": e.s, "--d": (i % 8) / 12 })}
            />
          ))}
        </div>
      )}
      <Haru face={face} />
    </div>
  );
}

const VIEWS: Record<number, ComponentType<ViewProps>> = {
  2: StampView,
  3: PosterView,
  4: ChatView,
  5: AutoView,
  6: WhiteView,
};

export function View({ week, ...props }: ViewProps & { week: number }) {
  const Stage = VIEWS[week];
  return Stage ? <Stage {...props} /> : null;
}
