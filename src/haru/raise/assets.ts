import type { DotForm, Face, MinseoFace } from "./story";

/** 게임 그림 경로. 그림은 public/haru/ 에 있고, agy(Gemini 4 Neon)로 생성한 뒤 줄여서 넣었다. */
const p = (name: string) => `/haru/${name}.jpg`;

export const BG = {
  title: p("bg_classroom"),
  room: p("bg_dotroom"),
  week: [
    p("bg_hallway"),
    p("bg_festival"),
    p("bg_festival"),
    p("bg_broadcast"),
    p("bg_classroom"),
    p("bg_whiteroom"),
  ],
  ending: p("bg_whiteroom"),
};

export const CG = [p("ev1"), p("ev2"), p("ev3"), p("ev4"), p("ev5"), p("ev6")];

export const PORTRAIT: Record<string, string> = {
  "dot-happy": p("dot_happy"),
  "dot-calm": p("dot_calm"),
  "dot-tired": p("dot_tired"),
  "dot-worried": p("dot_worried"),
  하루: p("haru_neutral"),
  "하루-sad": p("haru_sad"),
  "하루-smile": p("haru_smile"),
  "담당 선생님": p("teacher"),
};

export const ENDING_ART: Record<string, string> = {
  librarian: p("end_librarian"),
  tower: p("end_tower"),
  scale: p("end_scale"),
  liar: p("end_liar"),
  clumsy: p("end_clumsy"),
  growing: p("end_growing"),
};

/** 배경을 지운 전신 그림(webp). 다 자란 모습은 표정이 하나뿐이다. */
const cut = (name: string) => `/haru/${name}.webp`;
export function bodySrc(form: DotForm, face: Face): string {
  return form === "baby" || form === "child" ? cut(`body_${form}_${face}`) : cut(`body_${form}`);
}
export const MINSEO: Record<MinseoFace, string> = {
  uneasy: cut("minseo_uneasy"),
  hurt: cut("minseo_hurt"),
  relieved: cut("minseo_relieved"),
};
export const actSrc = (id: string) => p(`act_${id}`);
