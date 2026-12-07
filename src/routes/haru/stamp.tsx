import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { HARU_HEAD_LINKS } from "@/haru/head";
import { Hold } from "@/haru/stamp/Hold";
import { DENIED, GUESTS, LOOKED, QUEUE_SAYS, type Cut } from "@/haru/stamp/script";
import stampCss from "@/haru/stamp/stamp.css?url";
import { bgm, isMuted, setMuted, sfx, unlock } from "@/haru/raise/sound";

/** 연출 시험 장면: 도트의 눈으로 입장표를 읽고, 도장을 찍을지 고개를 들지 고른다. */
export const Route = createFileRoute("/haru/stamp")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 도장" }, { name: "robots", content: "noindex" }],
    links: [...HARU_HEAD_LINKS, { rel: "stylesheet", href: stampCss }],
  }),
  component: StampScene,
});

type Phase = "title" | "wide" | "scan" | "plea" | "choose" | "slam" | "denied" | "looked" | "end";
type Pick = "deny" | "look";

const WIDE = ["반딧불 축제의 밤.", "입구는 도트가 지킨다.", "지금부터 네가 도트야."];
const QUEUE_START = 23;
const QUEUE_MAX = 31;

function StampScene() {
  const [phase, setPhase] = useState<Phase>("title");
  const [line, setLine] = useState(0);
  const [guest, setGuest] = useState(0);
  const [ready, setReady] = useState(false); // 판독이 끝났는가
  const [stamped, setStamped] = useState(false);
  const [queue, setQueue] = useState(QUEUE_START);
  const [letGo, setLetGo] = useState(false); // 누르다가 손을 뗐는가
  const [pick, setPick] = useState<Pick | null>(null);
  const [done, setDone] = useState<Pick[]>([]);
  const [mute, setMute] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  const press = useCallback((p: number) => {
    stage.current?.style.setProperty("--p", String(p));
  }, []);

  useEffect(() => {
    setMute(isMuted());
    const list = timers.current;
    return () => {
      list.forEach((t) => window.clearTimeout(t));
      bgm("off");
    };
  }, []);

  // 판독: 확신이 정해질 때까지 기다렸다가 누를 수 있게 한다
  useEffect(() => {
    if (phase !== "scan") return;
    const haru = guest === GUESTS.length - 1;
    sfx("scan");
    if (haru) bgm("off");
    const t = window.setTimeout(
      () => {
        setReady(true);
        if (haru) {
          sfx("fail");
          setPhase("plea");
        }
      },
      haru ? 3200 : 1100,
    );
    return () => window.clearTimeout(t);
  }, [phase, guest]);

  // 시간 제한은 없다. 대신 망설이는 동안 뒤의 줄이 길어진다.
  useEffect(() => {
    if (phase !== "choose") return;
    const t = window.setInterval(() => setQueue((q) => Math.min(QUEUE_MAX, q + 1)), 2200);
    return () => window.clearInterval(t);
  }, [phase]);

  const begin = (from: "wide" | "haru") => {
    unlock();
    press(0);
    setLine(0);
    setReady(false);
    setStamped(false);
    setQueue(QUEUE_START);
    setLetGo(false);
    setPick(null);
    setGuest(from === "haru" ? GUESTS.length - 1 : 0);
    setPhase(from === "haru" ? "scan" : "wide");
    if (from === "wide") bgm("calm");
  };

  const admit = () => {
    sfx("stamp");
    setStamped(true);
    later(950, () => {
      setStamped(false);
      setReady(false);
      setGuest((g) => g + 1);
    });
  };

  const deny = () => {
    sfx("stamp");
    navigator.vibrate?.(80);
    setPick("deny");
    setStamped(true);
    setPhase("slam");
    later(2300, () => {
      setLine(0);
      setPhase("denied");
    });
  };

  const lookUp = () => {
    sfx("reveal");
    press(0);
    setPick("look");
    setLine(0);
    setPhase("looked");
    later(900, () => bgm("calm"));
  };

  const cuts: Cut[] = phase === "denied" ? DENIED : phase === "looked" ? LOOKED : [];
  const cut = cuts[line];

  const next = () => {
    sfx("click");
    if (phase === "wide") {
      if (line < WIDE.length - 1) setLine(line + 1);
      else setPhase("scan");
    } else if (phase === "plea") {
      setPhase("choose");
    } else if (line < cuts.length - 1) {
      setLine(line + 1);
    } else if (pick) {
      setDone((d) => (d.includes(pick) ? d : [...d, pick]));
      bgm("off");
      setPhase("end");
    }
  };

  const g = GUESTS[guest] ?? GUESTS[0]!;
  const isHaru = guest === GUESTS.length - 1;
  const dotEye = ["scan", "plea", "choose", "slam"].includes(phase) || phase === "denied";
  const says = QUEUE_SAYS[Math.floor((queue - QUEUE_START) / 2) % QUEUE_SAYS.length];
  const caption: Cut | undefined =
    phase === "wide"
      ? { who: "", say: WIDE[line] ?? "" }
      : phase === "plea"
        ? { who: "그림자", say: "저… 초대받았는데요. 제 이름, 거기 있잖아요." }
        : cut;
  const showTicket = ["scan", "plea", "choose", "slam"].includes(phase);

  return (
    <main className="haru">
      <div
        ref={stage}
        className={`stamp-stage ph-${phase} ${dotEye ? "doteye" : ""} ${stamped ? "hit" : ""}`}
        style={{ "--p": 0 } as CSSProperties}
      >
        <div className="st-bg" />
        {dotEye && <div className="st-lines" aria-hidden="true" />}

        {(showTicket || phase === "denied") && (
          <div
            key={`p${guest}`}
            className={`st-person ${phase === "denied" ? "leaving" : ""}`}
            aria-hidden="true"
          >
            <img className="shade" src={g.img} alt="" draggable={false} />
            {isHaru && <img className="face" src="/haru/haru_hurt.webp" alt="" draggable={false} />}
          </div>
        )}
        {phase === "looked" && (
          <div className="st-person awake">
            <img
              key={cut?.face ?? "wary"}
              src={`/haru/haru_${cut?.face ?? "wary"}.webp`}
              alt="하루"
              draggable={false}
            />
          </div>
        )}

        {showTicket && (
          <>
            <div className="st-hud left">
              <span>확신</span>
              <Confidence key={`c${guest}`} to={g.sure} wobble={isHaru} settled={ready} />
              <small>60%보다 낮으면 입장 거부</small>
            </div>
            <div className="st-hud right">
              <span>뒤에 선 줄</span>
              <b>{queue}명</b>
              {phase === "choose" && (
                <small key={says} className="grumble">
                  “{says}”
                </small>
              )}
            </div>
            <div
              key={`t${guest}`}
              className={`st-ticket ${isHaru ? "hand" : ""} ${ready ? "read" : ""}`}
            >
              <small>반딧불 축제 입장표</small>
              <p aria-label={`이름 ${g.name}`}>
                {[...g.name].map((c, i) => (
                  <i key={i}>{c}</i>
                ))}
              </p>
              <Guess key={`g${guest}`} tries={g.tries} result={g.result} settled={ready} />
              <span className="scanbar" aria-hidden="true" />
              {stamped && (
                <strong className={`mark ${isHaru ? "no" : "yes"}`}>
                  {isHaru ? "입장 거부" : "입장"}
                </strong>
              )}
            </div>
            <div
              className={`st-stamp ${isHaru ? "no" : "yes"} ${ready ? "in" : ""}`}
              aria-hidden="true"
            >
              <span className="grip" />
              <span className="base" />
            </div>
          </>
        )}
        {phase === "choose" && <div className="st-eyes" aria-hidden="true" />}

        {cut?.record && (
          <div className={`st-record ${pick === "deny" ? "no" : "yes"}`} key={line}>
            <small>도트의 기록</small>
            <b>하루</b>
            <p>{cut.record}</p>
          </div>
        )}

        <div className="st-bar upper" aria-hidden="true" />
        <div className="st-bar lower">
          {caption && (
            <button className="st-cap" onClick={next} data-testid="cap" key={`${phase}${line}`}>
              {caption.who && <b>{caption.who}</b>}
              <span>{caption.say}</span>
              <em>눌러서 계속 ▸</em>
            </button>
          )}
          {phase === "scan" && !isHaru && (
            <Hold
              key={`h${guest}`}
              label="입장 도장"
              hint={guest === 0 ? "꾹 누르고 있으면 찍혀요" : "꾹"}
              tone="yes"
              ms={650}
              disabled={!ready || stamped}
              onPress={press}
              onDone={admit}
            />
          )}
          {phase === "choose" && (
            <div className="st-choice">
              <Hold
                label="입장 거부 도장"
                hint={letGo ? "손이 멈췄다. 아직 찍히지 않았다" : "꾹 누르기 · 손을 떼면 멈춰요"}
                tone="no"
                ms={3600}
                heart
                onPress={press}
                onDone={deny}
                onStart={() => setLetGo(false)}
                onLetGo={() => setLetGo(true)}
              />
              <button className="st-look" onClick={lookUp} data-testid="look">
                <b>고개 들기</b>
                <small>표에서 눈을 떼고 앞을 본다</small>
              </button>
            </div>
          )}
        </div>

        {phase === "title" && (
          <section className="st-title">
            <h1>도장</h1>
            <p>소리를 켜면 더 좋아요. 1분쯤 걸립니다.</p>
            <button className="btn" onClick={() => begin("wide")} data-testid="begin">
              시작
            </button>
          </section>
        )}
        {phase === "end" && (
          <section className="st-title st-end">
            <h1>{pick === "deny" ? "도장은 찍혔다" : "고개를 들었다"}</h1>
            <ul>
              <li className={done.includes("deny") ? "on" : ""}>
                {done.includes("deny") ? "입장 거부 도장을 찍었다" : "?"}
              </li>
              <li className={done.includes("look") ? "on" : ""}>
                {done.includes("look") ? "고개를 들고 물어봤다" : "?"}
              </li>
            </ul>
            <button className="btn" onClick={() => begin("haru")} data-testid="again">
              하루 앞으로 돌아가기
            </button>
          </section>
        )}
        <button
          className="st-mute"
          aria-label={mute ? "소리 켜기" : "소리 끄기"}
          onClick={() => {
            setMuted(!mute);
            setMute(!mute);
          }}
        >
          {mute ? "🔇" : "🔊"}
        </button>
      </div>
    </main>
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
