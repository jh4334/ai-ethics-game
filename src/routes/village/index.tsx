import { createFileRoute } from "@tanstack/react-router";

import { Game } from "@/village/Game";
import villageCss from "@/village/village.css?url";

const ABOUT = "정답이 없는 AI 윤리의 순간을 걸어 다니며 겪고, 까닭을 골라 토론하는 교실 게임";

export const Route = createFileRoute("/village/")({
  head: () => ({
    meta: [
      { title: "깜박마을 · 1장 등불의 눈" },
      { name: "description", content: ABOUT },
      { property: "og:title", content: "깜박마을" },
      { property: "og:description", content: ABOUT },
    ],
    links: [{ rel: "stylesheet", href: villageCss }],
  }),
  component: Game,
});
