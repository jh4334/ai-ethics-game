import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { WEEKS } from "@/haru/raise/data";
import { bgm, isMuted, setMuted, sfx, unlock } from "@/haru/raise/sound";
import { addSeen } from "@/haru/raise/story";
import { Hold } from "./Hold";
import { buildScene, type Ctx, type Cut, type Id } from "./scenes";
import { View } from "./Views";

export type Phase =
  "intro" | "play" | "plea" | "choose" | "mid" | "choose2" | "slam" | "after" | "card";

/** 2~6주차 장면 하나를 처음부터 갈림길 정리까지 보여 준다. */
export function Cine({
  week,
  ctx: given,
  nextLabel,
  onPick,
  onNext,
}: {
  week: number;
  ctx: Ctx;
  nextLabel: string;
  onPick: (choice: Id) => void; // 고른 순간 바로 저장한다
  onNext: () => void;
}) {
  // 고르는 순간 게임은 다음 주로 넘어가지만, 이 장면은 시작할 때의 이야기로 끝까지 간다
  const [ctx] = useState(given);
  const scene = useMemo(() => buildScene(week, ctx), [week, ctx]);
  const info = WEEKS[week - 1];
  const [phase, setPhase] = useState<Phase>("intro");
  const [line, setLine] = useState(0);
  const [count, setCount] = useState(scene.count?.start ?? 0);
  const [stopped, setStopped] = useState(false);
  const [pick, setPick] = useState<Id | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [mute, setMute] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const slamTimer = useRef(0);

  /** 누른 정도(0~1)를 화면에 알린다. 매 프레임 다시 그리지 않도록 CSS 변수로만 전한다. */
  const press = useCallback((p: number) => {
    stage.current?.style.setProperty("--p", String(p));
    const sure = stage.current?.querySelector("[data-sure]");
    if (sure) sure.textContent = `${Math.round(41 + p * 58)}%`;
  }, []);

  useEffect(() => {
    unlock();
    setMute(isMuted());
    bgm("calm");
    return () => {
      window.clearTimeout(slamTimer.current);
      bgm("off");
    };
  }, []);

  // 시간 제한은 없다. 망설이는 동안 숫자만 늘어난다.
  const max = scene.count?.max ?? 0;
  useEffect(() => {
    if (phase !== "choose" || !max) return;
    const t = window.setInterval(() => setCount((c) => Math.min(max, c + 1)), 1900);
    return () => window.clearInterval(t);
  }, [phase, max]);

  const go = (p: Phase) => {
    setLine(0);
    setPhase(p);
  };
  const toPlea = useCallback(() => {
    bgm("off");
    setLine(0);
    setPhase("plea");
  }, []);

  const decide = (id: Id) => {
    setPick(id);
    setSeen(addSeen([`w${week}:${id}`]));
    onPick(id);
  };
  const tap = (id: Id) => {
    sfx("reveal");
    bgm("calm");
    decide(id);
    go("after");
  };
  const slam = () => {
    sfx("stamp");
    navigator.vibrate?.(80);
    decide(scene.hold.choice);
    setPhase("slam");
    slamTimer.current = window.setTimeout(() => go("after"), 2300);
  };

  let cuts: Cut[] = [];
  if (phase === "intro") cuts = scene.intro;
  else if (phase === "plea") cuts = scene.plea;
  else if (phase === "mid") cuts = scene.mid?.cuts ?? [];
  else if (phase === "after" && pick) cuts = scene.after[pick];
  const cut = cuts[line];

  const next = () => {
    sfx("click");
    if (line < cuts.length - 1) setLine(line + 1);
    else if (phase === "intro" && scene.play) go("play");
    else if (phase === "intro") toPlea();
    else if (phase === "plea") go("choose");
    else if (phase === "mid") go("choose2");
    else go("card");
  };

  const says = scene.count?.says ?? [""];
  const say = says[Math.floor((count - (scene.count?.start ?? 0)) / 2) % says.length];
  const taps = phase === "choose2" ? (scene.mid?.taps ?? []) : scene.taps;
  const choice = info?.choices.find((c) => c.id === pick);

  return (
    <div
      ref={stage}
      className={`cine ph-${phase}`}
      style={{ "--p": 0 } as CSSProperties}
      data-testid="cine"
      data-phase={phase}
    >
      <View
        week={week}
        phase={phase}
        line={line}
        cut={cut}
        pick={pick}
        ctx={ctx}
        press={press}
        onPlayed={toPlea}
      />

      {scene.count && ["play", "plea", "choose"].includes(phase) && (
        <div className="st-hud right">
          <span>{scene.count.label}</span>
          <b>
            {count}
            {scene.count.unit}
          </b>
          {phase === "choose" && (
            <small key={say} className="grumble">
              “{say}”
            </small>
          )}
        </div>
      )}

      {cut?.record && (
        <div className={`st-record ${cut.record.tone} ${cut.haru ? "low" : ""}`}>
          <small>{cut.record.head}</small>
          <b>{cut.record.name}</b>
          <p>{cut.record.text}</p>
        </div>
      )}

      <div className="st-bar upper">
        {week}주차 · {info?.title}
      </div>
      <div className="st-bar lower">
        {cut && (
          <button
            className="st-cap"
            onClick={next}
            data-testid="cap"
            key={`${phase}${line}`}
            autoFocus
          >
            {cut.who && <b>{cut.who}</b>}
            <span>{cut.say}</span>
            <em>눌러서 계속 ▸</em>
          </button>
        )}
        {(phase === "choose" || phase === "choose2") && (
          <div className={`st-choice n${taps.length + (phase === "choose" ? 1 : 0)}`}>
            {phase === "choose" && (
              <Hold
                label={scene.hold.label}
                hint={stopped ? scene.hold.stopped : scene.hold.hint}
                tone="no"
                ms={scene.hold.ms}
                heart
                onPress={press}
                onStart={() => setStopped(false)}
                onDone={slam}
                onLetGo={() => setStopped(true)}
              />
            )}
            {phase === "choose" && scene.mid && (
              <button
                className="st-look"
                onClick={() => {
                  sfx("reveal");
                  bgm("calm");
                  go("mid");
                }}
                data-testid="mid"
              >
                <b>{scene.mid.label}</b>
                <small>{scene.mid.sub}</small>
              </button>
            )}
            {taps.map((t) => (
              <button
                key={t.choice}
                className="st-look"
                onClick={() => tap(t.choice)}
                data-tap={t.choice}
              >
                <b>{t.label}</b>
                <small>{t.sub}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      {phase === "card" && info && choice && (
        <section className="st-card">
          <h2>{info.title}</h2>
          <ol>
            {info.choices.map((c) => {
              const mine = c.id === pick;
              const known = mine || seen.includes(`w${week}:${c.id}`);
              return (
                <li key={c.id} className={mine ? "mine" : known ? "known" : ""}>
                  {known ? c.text : "?"}
                </li>
              );
            })}
          </ol>
          <dl>
            <dt>지킨 것</dt>
            <dd>{choice.keep}</dd>
            <dt>치른 것</dt>
            <dd>{choice.cost}</dd>
          </dl>
          {choice.memory && <p>📌 {choice.memory}</p>}
          <button className="btn" onClick={onNext} data-testid="next-week">
            {nextLabel}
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
  );
}
