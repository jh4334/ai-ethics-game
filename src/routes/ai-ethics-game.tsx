import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-ethics-game")({
  head: () => ({ meta: [{ title: "AI 윤리 게임" }] }),
  component: AiEthicsGame,
});

function AiEthicsGame() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <h1 className="text-2xl font-semibold text-foreground">AI 윤리 게임</h1>
    </main>
  );
}
