import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Cine } from "@/haru/cine/Cine";
import type { Ctx } from "@/haru/cine/scenes";
import { HARU_HEAD_LINKS } from "@/haru/head";
import { WEEKS } from "@/haru/raise/data";

/** 선생님이 수업 전에 장면만 골라 보는 화면. 게임 진행에는 저장되지 않는다. */
export const Route = createFileRoute("/haru/scenes")({
  head: () => ({
    meta: [
      { title: "하루와 사라진 이름 · 장면 골라 보기" },
      { name: "robots", content: "noindex" },
    ],
    links: HARU_HEAD_LINKS,
  }),
  component: Scenes,
});

const PATHS: (Ctx & { label: string })[] = [
  {
    label: "앞에서 사람을 먼저 살폈다면",
    choices: ["c", "a", "a", "a", "a"],
    flags: ["practice"],
    heart: 80,
  },
  {
    label: "앞에서 빨리 넘겼다면",
    choices: ["b", "b", "b", "c", "b"],
    flags: ["opened"],
    heart: 20,
  },
];

function Scenes() {
  const [week, setWeek] = useState<number | null>(null);
  const [path, setPath] = useState(0);
  const p = PATHS[path] ?? PATHS[0]!;
  return (
    <div className="haru">
      {week ? (
        <Cine
          week={week}
          ctx={{ ...p, choices: p.choices.slice(0, week - 1) }}
          nextLabel="목록으로"
          onPick={() => {}}
          onNext={() => setWeek(null)}
        />
      ) : (
        <main className="book scenelist">
          <h1>장면 골라 보기</h1>
          <p>
            수업 전에 장면만 미리 볼 수 있어요. 앞에서 무엇을 골랐는지에 따라 대사가 달라집니다.
          </p>
          <div className="btnrow">
            {PATHS.map((x, i) => (
              <button
                key={x.label}
                className={`btn ${i === path ? "" : "ghost"}`}
                aria-pressed={i === path}
                onClick={() => setPath(i)}
                data-path={i}
              >
                {x.label}
              </button>
            ))}
          </div>
          <ol>
            {WEEKS.slice(1).map((w) => (
              <li key={w.n}>
                <button onClick={() => setWeek(w.n)} data-week={w.n}>
                  <b>
                    {w.n}주차 · {w.title}
                  </b>
                  <span>{w.theme}</span>
                </button>
              </li>
            ))}
          </ol>
          <Link to="/haru/teacher">선생님 화면으로</Link>
        </main>
      )}
    </div>
  );
}
