import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Eye } from "@/village/parts";
import { CHOICES, QUESTIONS, REASON_IDS, REASONS, type Choice } from "@/village/story";
import {
  add,
  emptyTally,
  parseTally,
  sideTotal,
  TALLY_KEY,
  type Counts,
  type Tally,
} from "@/village/tally";
import villageCss from "@/village/village.css?url";

export const Route = createFileRoute("/village/teacher")({
  head: () => ({
    meta: [{ title: "깜박마을 · 선생님 화면" }],
    links: [{ rel: "stylesheet", href: villageCss }],
  }),
  component: Teacher,
});

const SIDES: Choice[] = ["open", "closed"];

function Bar({ label, counts }: { label: string; counts: Counts }) {
  return (
    <>
      <h2>{label}</h2>
      <div className="bt-bar">
        {SIDES.map((s) => {
          const n = sideTotal(counts, s);
          return (
            n > 0 && (
              <div key={s} className={`bt-${s}`} style={{ flex: `${n} 1 0` }}>
                {CHOICES[s].short} {n}명
              </div>
            )
          );
        })}
      </div>
    </>
  );
}

function Teacher() {
  const [tally, setTally] = useState<Tally>(emptyTally);
  const [round, setRound] = useState<keyof Tally>("before");
  const [q, setQ] = useState(0);

  useEffect(() => {
    try {
      setTally(parseTally(localStorage.getItem(TALLY_KEY)));
    } catch {
      // 저장이 막힌 브라우저
    }
  }, []);
  const save = (t: Tally) => {
    setTally(t);
    try {
      localStorage.setItem(TALLY_KEY, JSON.stringify(t));
    } catch {
      // 저장이 막혀도 이 화면에서는 셀 수 있다
    }
  };
  const reset = () => {
    if (!window.confirm("센 숫자를 모두 지울까요? 되돌릴 수 없어요.")) return;
    save(emptyTally());
    setRound("before");
  };

  return (
    <main className="bt">
      <header>
        <h1>우리 반의 밤</h1>
        <div className="bt-tools">
          <button aria-pressed={round === "before"} onClick={() => setRound("before")}>
            토론 전
          </button>
          <button aria-pressed={round === "after"} onClick={() => setRound("after")}>
            토론 후
          </button>
          <button onClick={reset}>새 수업</button>
          <Link to="/village">학생 화면</Link>
        </div>
      </header>

      <Bar label="토론 전" counts={tally.before} />
      {round === "after" && <Bar label="토론 후" counts={tally.after} />}

      <div className="bt-cols">
        {SIDES.map((s) => (
          <section key={s}>
            <h2>
              <Eye choice={s} />
              {CHOICES[s].title}
            </h2>
            {REASON_IDS.filter((r) => REASONS[r].side === s).map((r) => (
              <div className="bt-reason" key={r}>
                <span>{REASONS[r].label}</span>
                <button
                  aria-label={`${REASONS[r].label}: 한 명 빼기`}
                  disabled={!tally[round][r]}
                  onClick={() => save(add(tally, round, r, -1))}
                >
                  −
                </button>
                <output>{tally[round][r]}</output>
                <button
                  aria-label={`${REASONS[r].label}: 한 명 더하기`}
                  onClick={() => save(add(tally, round, r, 1))}
                >
                  +
                </button>
              </div>
            ))}
          </section>
        ))}
      </div>

      <section className="bt-q">
        <h2>
          이야기 나눌 질문 {q + 1}/{QUESTIONS.length}
        </h2>
        <p>{QUESTIONS[q]}</p>
        <button onClick={() => setQ((q + 1) % QUESTIONS.length)}>다음 질문</button>
      </section>

      <details>
        <summary>40분 수업 흐름</summary>
        <ol>
          <li>15분: 각자 마을을 걸으며 이야기를 듣고, 정하고, 아침 마을을 둘러봅니다.</li>
          <li>5분: 까닭을 하나씩 읽으며 손을 들게 하고 +를 눌러 셉니다.</li>
          <li>
            15분: 다르게 고른 친구끼리 까닭을 묻고 답합니다. 어느 쪽도 정답이라고 말하지 않습니다.
          </li>
          <li>
            5분: 학생은 “이야기하고 왔어요”를 눌러 다시 고르고, 선생님은 ‘토론 후’로 바꿔 한 번 더
            셉니다.
          </li>
        </ol>
        <p>학생의 이름이나 답은 전송되지 않습니다. 센 숫자는 이 기기에만 남습니다.</p>
      </details>
    </main>
  );
}
