export type ColKey = "name" | "cls" | "item" | "mark" | "addr" | "phone" | "memo";
export type View = "board" | "desk";

export const COLS: { k: ColKey; label: string }[] = [
  { k: "name", label: "이름" },
  { k: "cls", label: "반" },
  { k: "item", label: "분실물" },
  { k: "mark", label: "물건 표식" },
  { k: "addr", label: "집 주소" },
  { k: "phone", label: "보호자 연락처" },
  { k: "memo", label: "메모" },
];

export type Row = Record<ColKey, string> & { id: string; who: string };

export const ROWS: Row[] = [
  {
    id: "h1",
    name: "김하늘",
    cls: "5-1",
    item: "파란 물통",
    mark: "★12",
    addr: "꽃샘로 3",
    phone: "010-○○○○-1203",
    memo: "",
    who: "5-1 김하늘",
  },
  {
    id: "h3",
    name: "김하늘",
    cls: "5-3",
    item: "파란 물통",
    mark: "◆08",
    addr: "버들길 41",
    phone: "010-○○○○-8841",
    memo: "",
    who: "5-3 김하늘",
  },
  {
    id: "ms",
    name: "박민서",
    cls: "5-2",
    item: "체육복",
    mark: "●05",
    addr: "새솔로 7 (지난달 이사)",
    phone: "010-○○○○-0507",
    memo: "전학 · 주소 알리지 말아 달라고 함",
    who: "박민서",
  },
  {
    id: "dy",
    name: "이도윤",
    cls: "5-1",
    item: "줄넘기",
    mark: "▲21",
    addr: "꽃샘로 12",
    phone: "010-○○○○-2112",
    memo: "",
    who: "이도윤",
  },
  {
    id: "sa",
    name: "최서아",
    cls: "5-1",
    item: "보청기 배터리 통",
    mark: "■03",
    addr: "은행나무길 2",
    phone: "010-○○○○-0302",
    memo: "친구들에게 아직 말 안 함",
    who: "최서아",
  },
  {
    id: "haru",
    name: "",
    cls: "5-1",
    item: "스케치북",
    mark: "✎17",
    addr: "",
    phone: "",
    memo: "상담실 사진이 끼워져 있음",
    who: "(이름 없음)",
  },
];

export type OriginalPick = "shred" | "box";

export const REVEAL: Record<
  OriginalPick,
  { label: string; keep: string; cost: string; next: string; toast: string }
> = {
  shred: {
    label: "파쇄",
    keep: "하루가 숨기고 싶었던 상담 메모가 어디에도 남지 않는다.",
    cost: "나중에 표가 잘못됐을 때 다시 확인할 원본이 없다.",
    next: "2장에서 잘못 읽힌 표를 대조할 때, 원본 대신 학생들이 가진 반쪽 표를 직접 모아야 해요.",
    toast: "📌 이 선택은 2장 「저울나무가 기운 쪽」에서 이어집니다.",
  },
  box: {
    label: "달빛 상자에 잠금",
    keep: "원본과 확인 과정을 함께 보존한다. 누가 언제 열었는지도 남는다.",
    cost: "상자를 누가 열 수 있는지 계속 정하고 지켜야 한다.",
    next: '5장에서 "누가 언제 원본을 열었는지" 기록이 증거로 다시 나타나요.',
    toast: "📌 이 선택은 5장 「손 없는 도장」에서 다시 나타납니다.",
  },
};

export const ITEM_COUNT = ROWS.filter((r) => r.id !== "haru").length;
