import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-ethics-game")({
  head: () => ({ meta: [{ title: "AI 윤리 게임" }] }),
  component: AiEthicsGame,
});

function AiEthicsGame() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4 text-center">
      <h1 className="text-2xl font-semibold text-foreground">AI 윤리 게임</h1>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium text-foreground">하루와 사라진 이름</h2>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/haru"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            학생 화면 · 하루와 사라진 이름
          </Link>
          <Link
            to="/haru/teacher"
            className="rounded-md border border-input px-4 py-2 text-sm font-medium text-foreground"
          >
            선생님 화면 · 결과 모으기
          </Link>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium text-foreground">깜박마을</h2>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/village"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            학생 화면 · 1장 등불의 눈
          </Link>
          <Link
            to="/village/teacher"
            className="rounded-md border border-input px-4 py-2 text-sm font-medium text-foreground"
          >
            선생님 화면 · 토론하기
          </Link>
        </div>
      </section>
    </main>
  );
}
