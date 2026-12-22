import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { LessonFlow } from "@/village/LessonFlow";
import { ONLINE } from "@/village/room";
import { keepChapter, loadChapter } from "@/village/state";
import {
  CHAPTER_NOS,
  CHAPTERS,
  chapterTitle,
  CHOICES,
  NPC_NAMES,
  REASON_IDS,
  REASONS,
  STARTERS,
  type ChapterNo,
} from "@/village/story";
import villageCss from "@/village/village.css?url";

export const Route = createFileRoute("/village/guide")({
  head: () => ({
    meta: [{ title: "깜박마을 · 수업 안내" }],
    links: [{ rel: "stylesheet", href: villageCss }],
  }),
  component: Guide,
});

/** 처음 쓰는 선생님이 설명 없이 수업할 수 있게 하는 한 장. A4 한 쪽에 인쇄된다. */
function Guide() {
  const [ch, setCh] = useState<ChapterNo>(1);
  useEffect(() => setCh(loadChapter()), []);
  const { about, sides, questions } = CHAPTERS[ch];
  return (
    <main className="bg">
      <header>
        <h1>깜박마을 {chapterTitle(ch)} · 수업 안내</h1>
        <div className="bt-tools">
          {CHAPTER_NOS.map((n) => (
            <button
              key={n}
              aria-pressed={ch === n}
              onClick={() => {
                keepChapter(n);
                setCh(n);
              }}
            >
              {n}장
            </button>
          ))}
          <button onClick={() => window.print()}>인쇄</button>
          <Link to="/village/teacher">선생님 화면</Link>
        </div>
      </header>
      <p>{about} 정답은 없고, 학생은 글을 쓰지 않고 까닭을 고릅니다.</p>

      <h2>준비</h2>
      <ul>
        <li>학생 기기(태블릿, 휴대폰, 컴퓨터)와 인터넷. 설치와 로그인은 없습니다.</li>
        {ONLINE ? (
          <li>
            선생님 화면을 TV에 띄우고 ‘수업 코드 만들기’를 누릅니다. 학생은 QR을 찍거나 숫자 여섯
            개를 넣고 들어옵니다. 어느 쪽으로 들어와도 선생님이 고른 이야기가 열립니다. 기기 한 대가
            한 표이니, 기기가 모자라면 짝과 함께 정합니다.
          </li>
        ) : (
          <li>선생님 화면을 TV에 띄웁니다. 학생은 학생 화면 주소로 들어옵니다.</li>
        )}
        <li>인터넷이 불안하면 ‘손들기로 세기’로 바꿔 손을 들게 하고 셉니다.</li>
      </ul>

      <h2>40분 수업 흐름</h2>
      <LessonFlow />

      <h2>두 가지 선택과 학생이 고르는 까닭</h2>
      <div className="bg-cols">
        {sides.map((s) => (
          <section key={s}>
            <h3>
              {CHOICES[s].title} <small>({CHOICES[s].detail})</small>
            </h3>
            <ul>
              {REASON_IDS.filter((r) => REASONS[r].side === s).map((r) => (
                <li key={r}>
                  {REASONS[r].label} <small>· {NPC_NAMES[REASONS[r].from]}</small>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <h2>이야기 나눌 질문</h2>
      <ol>
        {questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
      <p>말을 시작하기 어려워하면 이렇게 시작하게 합니다: {STARTERS.join(" / ")}</p>

      <h2>이럴 때는</h2>
      <ul>
        <li>
          <b>“정답이 뭐예요?”라고 물으면:</b> 어느 쪽을 골라도 지킨 것과 내준 것이 있다고 답합니다.
          아침 마을에서 본 것을 서로 말하게 합니다.
        </li>
        <li>
          <b>모두 같은 쪽을 골랐으면:</b> 짝을 지어 한 사람이 카드의 질문을 읽고 반대쪽이 되어
          묻습니다.
        </li>
        <li>
          <b>일찍 끝낸 학생은:</b> 카드의 ‘마을 걷기’를 눌러 아침 마을을 다시 둘러보고, 친구에게
          물을 것을 생각합니다.
        </li>
        <li>
          <b>선택을 바꾼 학생이 있으면:</b> 무엇을 듣고 생각이 움직였는지 묻습니다. 바꾸지 않은 것도
          같은 무게로 다룹니다.
        </li>
      </ul>
      <p>
        <small>
          {ONLINE
            ? "학생의 이름은 받지 않습니다. 임의로 만든 기기 번호와 고른 답만 저장하고, 30일이 지난 수업은 지웁니다."
            : "학생의 이름이나 답은 전송되지 않습니다."}
        </small>
      </p>
    </main>
  );
}
