import { useCallback, useEffect, useState } from "react";

import { bodySrc, MINSEO, PORTRAIT } from "./assets";
import type { Stats } from "./data";
import { Pic } from "./Pic";
import { sfx } from "./sound";
import {
  clampHeart,
  CLUES,
  LOOKS_ALLOWED,
  optOpen,
  type ClueId,
  type DotForm,
  type DuelNode,
  type Face,
  type Opt,
} from "./story";

/** 사건 현장에서 단서를 찾는다. 두 곳만 볼 수 있어, 무엇을 봤는지에 따라 할 수 있는 말이 달라진다. */
export function Look({ form, onDone }: { form: DotForm; onDone: (clues: ClueId[]) => void }) {
  const [found, setFound] = useState<ClueId[]>([]);
  const last = CLUES.find((c) => c.id === found[found.length - 1]);
  const left = LOOKS_ALLOWED - found.length;
  return (
    <section className="scene fullscene look">
      <p className="lookgoal">
        {left > 0 ? `종이 울리기 전에 ${left}곳만 더 살펴볼 수 있어요` : "딩동댕! 종이 울렸어요"}
      </p>
      <DotBody form={form} face="happy" className="looker" />
      {CLUES.map((c) => {
        const on = found.includes(c.id);
        return (
          <button
            key={c.id}
            className={`spot spot-${c.id} ${on ? "on" : ""}`}
            disabled={on || left <= 0}
            onClick={() => {
              sfx("up");
              setFound((f) => [...f, c.id]);
            }}
            data-clue={c.id}
          >
            <i>{on ? "✓" : c.icon}</i>
            {c.label}
          </button>
        );
      })}
      <div className="sayline" role="status">
        {last ? (
          <>
            <p>{last.found}</p>
            <p className="opened">🔓 할 수 있는 말이 생겼어요: {last.opens}</p>
          </>
        ) : (
          <p>도트가 분실물 명단을 붙이려 한다. 먼저 어디를 살펴볼까?</p>
        )}
        {left <= 0 && (
          <button className="btn" onClick={() => onDone(found)} data-testid="look-done">
            도트에게 간다 ▸
          </button>
        )}
      </div>
    </section>
  );
}

export function DotBody({
  form,
  face,
  className = "",
}: {
  form: DotForm;
  face: Face;
  className?: string;
}) {
  return (
    <Pic
      src={bodySrc(form, face)}
      alt="도트"
      className={`dotbody form-${form} ${className}`}
      fallback={
        <Pic src={PORTRAIT[`dot-${face}`]} alt="도트" className={`dotbody round ${className}`} />
      }
    />
  );
}

/** 마주 보고 짧은 말을 고르는 장면. 고를 때마다 민서의 마음이 움직인다. */
export function Duel({
  nodes,
  start,
  heart: heart0,
  clues,
  stats,
  form,
  onDone,
}: {
  nodes: Record<string, DuelNode>;
  start: string;
  heart: number;
  clues: readonly string[];
  stats: Stats;
  form: DotForm;
  onDone: (r: { opt: Opt; heart: number; path: string[] }) => void;
}) {
  const [id, setId] = useState(start);
  const [heart, setHeart] = useState(heart0);
  const [path, setPath] = useState<string[]>([]);
  const [opt, setOpt] = useState<Opt | null>(null);
  const [step, setStep] = useState<"line" | "mine" | "reply">("line");
  const node = nodes[id];

  const pick = useCallback(
    (o: Opt) => {
      if (opt || !node) return;
      if (!optOpen(o, clues, stats)) {
        sfx("lock");
        return;
      }
      sfx("choose");
      setOpt(o);
      setPath((p) => [...p, `${node.id}:${o.id}`]);
      setStep("mine");
    },
    [opt, node, clues, stats],
  );
  const go = useCallback(() => {
    if (!opt) return;
    if (step === "mine") {
      setHeart((h) => clampHeart(h + opt.heart));
      if (node?.minseo && opt.heart) sfx(opt.heart > 0 ? "up" : "down");
      setStep("reply");
      return;
    }
    if (opt.to) {
      sfx("click");
      setId(opt.to);
      setOpt(null);
      setStep("line");
    } else {
      onDone({ opt, heart, path });
    }
  }, [opt, step, node, heart, path, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (opt && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        go();
      }
      const o = node?.opts[Number(e.key) - 1];
      if (!opt && o) pick(o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opt, node, go, pick]);

  if (!node) return null;
  const line =
    step === "mine" && opt
      ? { who: "me", say: opt.say }
      : step === "reply" && opt
        ? opt.reply
        : { who: node.who, say: node.say };
  const reacted = step === "reply" && opt ? opt.heart : 0;
  const minseo = node.minseo && (reacted > 0 ? "relieved" : reacted < 0 ? "hurt" : node.minseo);
  const name = line.who === "me" ? "나" : line.who === "dot" ? "도트" : "민서";

  return (
    <section className={`scene fullscene duel ${node.minseo ? "" : "solo"}`}>
      {node.minseo && (
        <div className="heart" aria-label={`민서의 마음 ${heart}`}>
          <span className="hname">민서의 마음</span>
          <span className="htrack">
            <span style={{ width: `${heart}%` }} className={heart < 30 ? "low" : ""} />
          </span>
          {reacted !== 0 && (
            <b key={path.length} className={reacted > 0 ? "up" : "down"}>
              {reacted > 0 ? "▲" : "▼"}
            </b>
          )}
        </div>
      )}
      <DotBody
        form={form}
        face={reacted < 0 ? "worried" : node.dot}
        className={`actor left ${line.who === "dot" ? "talking" : ""}`}
      />
      {minseo && (
        <Pic
          src={MINSEO[minseo]}
          alt="민서"
          className={`actor right ${line.who === "minseo" ? "talking" : ""}`}
        />
      )}
      {step === "line" && (
        <div className="words" key={id}>
          {node.opts.map((o, i) => {
            const open = optOpen(o, clues, stats);
            return (
              <button
                key={o.id}
                className={`word ${open ? "" : "locked"} ${o.clue && open ? "byclue" : ""}`}
                aria-disabled={!open}
                onClick={() => pick(o)}
                data-opt={o.id}
              >
                <i>{open ? i + 1 : "🔒"}</i>
                <span>
                  <b>{open ? o.word : "찾지 못한 단서"}</b>
                  {open && <small>{o.say}</small>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {opt ? (
        <button className={`sayline by-${line.who}`} onClick={go} data-testid="duel-next">
          <b>{name}</b>
          <span>{line.say}</span>
          <em>눌러서 계속 ▸</em>
        </button>
      ) : (
        <div className={`sayline by-${line.who}`}>
          <b>{name}</b>
          <span>{line.say}</span>
        </div>
      )}
    </section>
  );
}
