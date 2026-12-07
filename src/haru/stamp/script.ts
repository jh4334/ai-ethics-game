/** 시험 장면 「도장」의 대사와 손님 */
export type Cut = {
  who: string;
  say: string;
  face?: "wary" | "hurt" | "relieved";
  record?: string;
};

export type Guest = {
  name: string;
  img: string; // 도트의 눈에는 그림자로만 보인다
  sure: number;
  tries: string[];
  result: string;
};

/** 마지막 손님이 하루다 */
export const GUESTS: Guest[] = [
  { name: "민서", img: "/haru/minseo_relieved.webp", sure: 99, tries: ["읽는 중"], result: "민서" },
  { name: "지우", img: "/haru/minseo_uneasy.webp", sure: 98, tries: ["읽는 중"], result: "지우" },
  {
    name: "하루",
    img: "/haru/haru_hurt.webp",
    sure: 41,
    tries: ["히루?", "하로?", "허루?", "차루?"],
    result: "읽을 수 없음",
  },
];

export const QUEUE_SAYS = ["왜 안 들어가요?", "빨리요!", "다리 아파요.", "축제 다 끝나겠다."];

export const DENIED: Cut[] = [
  { who: "그림자", say: "…알겠어요." },
  { who: "도트", say: "처리 끝! 다음 분." },
  { who: "", say: "그날 밤 도트는 표 100장 가운데 94장을 맞게 읽었다." },
  { who: "", say: "못 읽은 6장은 모두 손글씨였다." },
  { who: "", say: "하루는 문 앞까지 왔었다.", record: "축제에 오지 않음" },
];

export const LOOKED: Cut[] = [
  { who: "도트", say: "아. 표 뒤에 네가 있었구나.", face: "wary" },
  { who: "하루", say: "하루요. 손으로 쓴 건데… 제가 잘못 썼어요?", face: "hurt" },
  { who: "도트", say: "아니. 네가 틀린 게 아니라 내가 못 읽은 거야.", face: "hurt" },
  { who: "뒤에 선 아이", say: "아직이에요? 벌써 노래 시작했단 말이에요!", face: "wary" },
  { who: "하루", say: "…물어봐 줘서 고마워요.", face: "relieved" },
  {
    who: "",
    say: "뒤에 선 친구들은 첫 노래를 놓쳤다.",
    face: "relieved",
    record: "입장 · 이름을 직접 물어봄",
  },
];
