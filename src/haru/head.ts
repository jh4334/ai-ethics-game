import haruCss from "./haru.css?url";
import cineCss from "./cine/cine.css?url";
import scenesCss from "./scenes.css?url";

export const HARU_HEAD_LINKS = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Nanum+Pen+Script&display=swap",
  },
  { rel: "stylesheet", href: haruCss },
  { rel: "stylesheet", href: scenesCss },
  { rel: "stylesheet", href: cineCss },
];
