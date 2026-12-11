import { useEffect, useRef, useState } from "react";

import { ledger, type Answer } from "./state";
import { CHOICES, DEBATE, REASONS, STARTERS, type Choice, type Line } from "./story";

const CHAR_MS = 32;

export function Talk({
  lines,
  onDone,
  blip,
}: {
  lines: Line[];
  onDone: () => void;
  blip: () => void;
}) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const line = lines[i] ?? { text: "" };
  const { text } = line;
  const full = n >= text.length;

  useEffect(() => {
    if (full) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(text.length);
      return;
    }
    if (n % 3 === 0) blip();
    const id = setTimeout(() => setN(n + 1), CHAR_MS);
    return () => clearTimeout(id);
  }, [n, full, text, blip]);

  const go = () => {
    if (!full) setN(text.length);
    else if (i + 1 < lines.length) {
      setN(0);
      setI(i + 1);
    } else onDone();
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!["Space", "Enter", "KeyZ"].includes(e.code)) return;
      e.preventDefault();
      if (!e.repeat) goRef.current();
    };
    // 스페이스는 손을 뗄 때 버튼을 한 번 더 누르므로 막는다
    const up = (e: KeyboardEvent) => e.code === "Space" && e.preventDefault();
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
    };
  }, []);

  return (
    <button className="bv-talk" onClick={go}>
      {line.who && <strong>{line.who}</strong>}
      <span aria-hidden="true">
        {text.slice(0, n)}
        <i>{text.slice(n)}</i>
      </span>
      <span className="bv-sr" aria-live="polite">
        {text}
      </span>
      <b aria-hidden="true">{full ? "▼" : ""}</b>
    </button>
  );
}

const EYES: Record<Choice, string> = {
  open: "M4 1h8v1H4zM2 2h2v1H2zM12 2h2v1h-2zM1 3h1v4H1zM14 3h1v4h-1zM2 7h2v1H2zM12 7h2v1h-2zM4 8h8v1H4zM6 3h4v4H6z",
  closed:
    "M1 4h1v1H1zM14 4h1v1h-1zM2 5h2v1H2zM12 5h2v1h-2zM4 6h8v1H4zM3 7h1v1H3zM7 8h2v1H7zM12 7h1v1h-1z",
};
export function Eye({ choice }: { choice: Choice }) {
  return (
    <svg className="bv-eye" viewBox="0 0 16 10" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d={EYES[choice]} />
    </svg>
  );
}

function afterword(first: Answer, last: Answer) {
  if (last.choice !== first.choice)
    return `처음에는 “${CHOICES[first.choice].title}”라고 했다. 생각이 움직였다.`;
  if (last.reason !== first.reason)
    return `선택은 같지만 까닭이 달라졌다. 처음 까닭은 “${REASONS[first.reason].label}”였다.`;
  return "다른 이야기를 듣고도 처음 생각을 지켰다.";
}

export function Card({
  first,
  last,
  note,
  onAgain,
  onWalk,
  onTitle,
}: {
  first: Answer;
  last: Answer | undefined;
  note: string;
  onAgain: () => void;
  onWalk: () => void;
  onTitle: () => void;
}) {
  const now = last ?? first;
  const { kept, given } = ledger(first.choice);
  return (
    <section className="bv-panel bv-card" role="dialog" aria-label="내 기록">
      <h2>{last ? "나의 두 번째 생각" : "내가 정한 밤"}</h2>
      <div className="bv-answer">
        <Eye choice={now.choice} />
        <div>
          <strong>{CHOICES[now.choice].title}</strong>
          <span>{REASONS[now.reason].label}</span>
        </div>
      </div>
      {last ? (
        <p>{afterword(first, last)}</p>
      ) : (
        <>
          <div className="bv-two bv-ledger">
            <div>
              <h3>지킨 것</h3>
              <ul>
                {kept.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>내준 것</h3>
              <ul>
                {given.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="bv-ask">
            <strong>{DEBATE[first.choice].who}의 질문</strong>
            <p>“{DEBATE[first.choice].ask}”</p>
          </div>
          <div>
            <h3>친구와 이야기할 시간. 이렇게 말을 시작해 보자</h3>
            <ul className="bv-starters">
              {STARTERS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </>
      )}
      {note && (
        <p className="bv-note" role="status">
          {note}
        </p>
      )}
      <div className="bv-row">
        {last ? (
          <button className="bv-main" onClick={onTitle}>
            마치기
          </button>
        ) : (
          <button className="bv-main" onClick={onAgain}>
            이야기하고 왔어요
          </button>
        )}
        <button onClick={onWalk}>마을 걷기</button>
      </div>
    </section>
  );
}
