export type Sentence = { t: string; a: string[][] };
export type SlotValues = (string | null)[][];

export const WORD_BANK = [
  "물건 표식",
  "이름",
  "반",
  "집 주소",
  "보호자 연락처",
  "상담 메모",
  "✎17",
  "00:17",
  "★12",
];

export function buildSentences(markKept: boolean): Sentence[] {
  return [
    markKept
      ? {
          t: "주인 없는 스케치북의 표식 {0}은 하루의 이름이 사라진 시각 {1}과 같은 숫자다.",
          a: [["✎17"], ["00:17"]],
        }
      : { t: "스케치북의 {0}을 가려서, 하루와 이어질 단서를 잃었다.", a: [["물건 표식"]] },
    { t: "이름을 가려도 {0}이 보이면 주인은 자기 물건을 알아볼 수 있다.", a: [["물건 표식"]] },
    {
      t: "복도 게시판에 {0}를 붙이면 지나가는 누구나 읽을 수 있다.",
      a: [["집 주소", "보호자 연락처", "상담 메모"]],
    },
  ];
}

export function emptySlots(sents: Sentence[]): SlotValues {
  return sents.map((s) => s.a.map(() => null));
}

/** 빈칸별 정답 여부. 문장 단위로 맞은 문장과 틀린 빈칸 수를 돌려준다. */
export function checkSentences(sents: Sentence[], vals: SlotValues) {
  let wrong = 0;
  const right = sents.map((s, i) => {
    const bad = s.a.filter((accept, j) => !accept.includes(vals[i]?.[j] ?? "")).length;
    wrong += bad;
    return bad === 0;
  });
  return { wrong, right };
}

export function fillText(s: Sentence, vals: (string | null)[]) {
  return s.t.replace(/\{(\d)\}/g, (_, j: string) => vals[Number(j)] ?? "____");
}
