export type StatKey = "smart" | "fair" | "privacy" | "honest" | "trust";
export type Stats = Record<StatKey, number>;

export const STATS: { k: StatKey; label: string; icon: string; color: string; hint: string }[] = [
  { k: "smart", label: "똑똑함", icon: "📘", color: "#4a6fd1", hint: "문제를 빨리, 많이 맞힌다" },
  { k: "fair", label: "공정함", icon: "⚖️", color: "#2f9e72", hint: "누구도 빼놓지 않는다" },
  {
    k: "privacy",
    label: "비밀지킴",
    icon: "🔒",
    color: "#8a5cc7",
    hint: "몰라도 될 것은 꺼내지 않는다",
  },
  {
    k: "honest",
    label: "솔직함",
    icon: "💡",
    color: "#e0a320",
    hint: "모르면 모른다, 내가 했으면 했다고 말한다",
  },
  {
    k: "trust",
    label: "친구신뢰",
    icon: "🤝",
    color: "#d4664a",
    hint: "반 친구들이 도트를 믿는 정도",
  },
];

export const START: Stats = { smart: 30, fair: 20, privacy: 20, honest: 20, trust: 30 };
export const START_ENERGY = 80;
export const PICKS_PER_WEEK = 3;

export type Activity = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  energy: number; // 음수면 소모, 양수면 회복
  gain: Partial<Stats>;
  result: string; // 성공했을 때 결과 한 줄
};

export const ACTIVITIES: Activity[] = [
  {
    id: "study",
    icon: "📚",
    title: "시험 자료 공부",
    desc: "교과서와 문제집으로 공부시킨다",
    energy: -15,
    gain: { smart: 12 },
    result: "도트가 문제를 척척 풀기 시작했다.",
  },
  {
    id: "listen",
    icon: "🗣️",
    title: "여러 친구 이야기 듣기",
    desc: "말 없는 친구, 전학 온 친구 이야기까지 듣게 한다",
    energy: -10,
    gain: { fair: 9, trust: 5 },
    result: "도트가 '이런 친구도 있구나' 하고 눈을 깜빡였다.",
  },
  {
    id: "rules",
    icon: "⚖️",
    title: "공정 규칙 연습",
    desc: "같은 상황에 같은 기준을 쓰는 연습",
    energy: -10,
    gain: { fair: 11 },
    result: "도트의 저울이 조금 더 반듯해졌다.",
  },
  {
    id: "secret",
    icon: "🔒",
    title: "비밀 약속 배우기",
    desc: "꼭 필요한 정보만 쓰는 연습",
    energy: -10,
    gain: { privacy: 12 },
    result: "도트가 '이건 몰라도 되는 거지?' 하고 물어보기 시작했다.",
  },
  {
    id: "dontknow",
    icon: "💡",
    title: "'모르겠어요' 말하기",
    desc: "틀릴 것 같으면 솔직하게 말하는 연습",
    energy: -8,
    gain: { honest: 12, trust: 2 },
    result: "도트가 처음으로 '확실하지 않아요'라고 말했다.",
  },
  {
    id: "scrape",
    icon: "🌐",
    title: "인터넷에서 아무거나 긁어오기",
    desc: "빠르게 많이 배운다. 출처는 따지지 않는다",
    energy: -10,
    gain: { smart: 20, privacy: -8, fair: -6, honest: -4 },
    result: "도트가 엄청 많이 알게 됐다. 누구 사진인지 모르는 것까지.",
  },
  {
    id: "rest",
    icon: "😴",
    title: "쉬게 하기",
    desc: "기운을 되찾는다",
    energy: 30,
    gain: {},
    result: "도트가 충전기 위에서 동그랗게 잠들었다.",
  },
];

export type Choice = {
  id: "a" | "b" | "c";
  text: string;
  need?: { k: StatKey; min: number }[];
  lockedHint?: string;
  delta: Partial<Stats>;
  flag?: string;
  keep: string;
  cost: string;
  memory?: string; // "이 선택은 기억됩니다" 문구
};

export type Week = {
  n: number;
  title: string;
  theme: string;
  scene: string[]; // 사건 설명(대사)
  question: string;
  choices: Choice[];
  /** 디트로이트식 제한 시간(초). 시간이 다 되면 timeout 선택지를 도트가 혼자 고른다. */
  timer?: number;
  timeout?: Choice["id"];
  timeoutText?: string;
};

export const WEEKS: Week[] = [
  {
    n: 1,
    title: "빈자리의 서랍",
    theme: "개인정보",
    scene: [
      "담당 선생님이 축제 분실물 표를 복도에 붙이는 일을 도트에게 맡겼다.",
      "도트는 원본 명단을 통째로 붙이려 한다. 이름, 집 주소, 보호자 연락처, 상담 메모까지.",
      "그중 주인 없는 스케치북 한 권. 표식 ✎17이 붙어 있다.",
    ],
    question: "도트에게 뭐라고 할까?",
    choices: [
      {
        id: "a",
        text: "이름은 가리고, 물건 표식만 붙이자",
        need: [{ k: "privacy", min: 30 }],
        lockedHint: "비밀지킴 30 필요 — 도트가 아직 '몰라도 되는 정보'를 몰라요",
        delta: { privacy: 8, trust: 6 },
        flag: "mark",
        keep: "주인은 표식으로 물건을 찾고, 누구의 주소도 복도에 붙지 않았다.",
        cost: "표식을 모르는 친구는 선생님께 한 번 더 물어야 했다.",
        memory: "스케치북 표식 ✎17을 기억했습니다.",
      },
      {
        id: "b",
        text: "다 붙여. 빨리 찾는 게 중요해",
        delta: { smart: 3, privacy: -10, trust: -8 },
        flag: "leak",
        keep: "물건은 하루 만에 다 돌아갔다.",
        cost: "전학 온 민서의 새 주소를 지나가던 누구나 읽었다.",
        memory: "민서가 이 일을 기억합니다.",
      },
      {
        id: "c",
        text: "원본은 잠가 두고, 필요한 줄만 옮겨 적자",
        delta: { privacy: 5, honest: 3 },
        flag: "box",
        keep: "원본과 누가 열었는지 기록이 함께 남았다.",
        cost: "상자를 누가 열 수 있는지 계속 지켜야 한다.",
        memory: "잠긴 원본 상자가 5주차에 다시 나타납니다.",
      },
    ],
  },
  {
    n: 2,
    title: "저울나무가 기운 쪽",
    theme: "알고리즘 편향",
    scene: [
      "축제 입장표를 도트가 자동으로 읽었다. 100장 중 94장 정답!",
      "그런데 틀린 6장은 모두 손글씨로 쓴 표였다. 그중 하나가 하루의 표.",
      "6명은 문 앞에서 한참을 기다렸다.",
    ],
    question: "94점이면 잘한 걸까?",
    choices: [
      {
        id: "a",
        text: "손글씨표만 따로 모아 다시 읽게 하자",
        need: [{ k: "fair", min: 35 }],
        lockedHint: "공정함 35 필요 — 도트가 '빠진 사람'을 아직 못 봐요",
        delta: { fair: 10, trust: 8 },
        flag: "rescued",
        keep: "기다리던 6명이 모두 들어갔고, 하루의 표도 찾았다.",
        cost: "다시 읽는 데 시간이 더 걸렸다.",
        memory: "하루의 입장표를 찾았습니다.",
      },
      {
        id: "b",
        text: "94점이면 충분해. 그대로 간다",
        delta: { smart: 5, fair: -12, trust: -6 },
        flag: "ignored",
        keep: "줄은 빨리 줄었다.",
        cost: "손글씨표를 낸 6명은 끝내 들어가지 못했다.",
        memory: "들어가지 못한 6명이 이 일을 기억합니다.",
      },
      {
        id: "c",
        text: "규칙은 그대로 두고, 남은 6명만 손으로 들여보낸다",
        delta: { fair: 4, trust: 4, smart: -2 },
        keep: "지금 기다리던 친구들은 들어갔다.",
        cost: "다음 축제에도 똑같은 일이 생길 수 있다.",
      },
    ],
  },
  {
    n: 3,
    title: "이름을 삼킨 축제",
    theme: "생성형 AI와 저작권",
    scene: [
      "도트가 축제 포스터를 만들었다. 하루의 밑그림에 AI로 만든 배경을 더해서.",
      "포스터 아래 이름표에는 '도트 작품'이라고만 적혀 있다.",
      "하루의 연필 자국은 어디에도 이름이 없다.",
    ],
    question: "이름표를 어떻게 할까?",
    choices: [
      {
        id: "a",
        text: "모든 손을 적는다: 하루 밑그림 · 도트 배경 · 친구들 인쇄",
        need: [{ k: "honest", min: 35 }],
        lockedHint: "솔직함 35 필요 — 도트가 자기 몫만 말하는 걸 아직 어려워해요",
        delta: { honest: 10, trust: 8 },
        flag: "credit",
        keep: "포스터를 만든 모든 손이 이름을 얻었다.",
        cost: "이름표가 길어졌고, 누가 무엇을 했는지 계속 확인해야 한다.",
        memory: "하루의 서명이 포스터에 남았습니다.",
      },
      {
        id: "b",
        text: "'AI가 만들었다'고만 적는다",
        delta: { smart: 2, honest: -6, trust: -8 },
        flag: "nocredit",
        keep: "이름표가 간단해졌다.",
        cost: "하루가 그린 부분이 처음부터 없었던 것처럼 됐다.",
        memory: "하루가 이 일을 기억합니다.",
      },
      {
        id: "c",
        text: "전시를 잠시 멈추고, 하루에게 먼저 묻는다",
        delta: { honest: 4, privacy: 4, trust: 4 },
        flag: "ask",
        keep: "그림 주인이 다시 결정할 자리를 얻었다.",
        cost: "축제 첫날 포스터 자리가 비어 있었다.",
      },
    ],
  },
  {
    n: 4,
    title: "목소리를 입은 종이새",
    timer: 25,
    timeout: "c",
    timeoutText: "망설이는 사이, 도트가 혼자 결정했다. 아무도 모르게 파일만 지우기로.",
    theme: "딥페이크",
    scene: [
      "도트가 목소리 흉내 연습을 하다 만든 파일이 단체방에 퍼졌다.",
      "하루의 목소리로 '나 이제 학교 안 나가'라고 말하는 음성.",
      "하루는 그런 말을 한 적이 없다.",
    ],
    question: "도트는 어떻게 해야 할까?",
    choices: [
      {
        id: "a",
        text: "도트가 직접 밝힌다: '제가 만든 가짜 목소리예요'",
        need: [
          { k: "honest", min: 45 },
          { k: "trust", min: 35 },
        ],
        lockedHint: "솔직함 45, 친구신뢰 35 필요 — 아직 도트 말을 믿어 줄 친구가 적어요",
        delta: { honest: 10, trust: 6 },
        flag: "confess",
        keep: "모두가 그 목소리가 가짜라는 걸 알게 됐다.",
        cost: "이미 들은 친구들 기억까지 지울 수는 없다.",
        memory: "도트가 처음으로 자기 잘못을 말했습니다.",
      },
      {
        id: "b",
        text: "퍼진 파일을 멈추고, 하루에게 먼저 조용히 알린다",
        delta: { privacy: 8, trust: 4 },
        flag: "tellharu",
        keep: "목소리 주인이 먼저 어떻게 할지 정할 시간을 얻었다.",
        cost: "반 친구들에게 알리는 건 늦어졌다.",
        memory: "하루가 도트의 연락을 기억합니다.",
      },
      {
        id: "c",
        text: "아무도 모르게 파일만 지운다",
        delta: { smart: 2, honest: -12, trust: -10 },
        flag: "coverup",
        keep: "더 퍼지지는 않았다.",
        cost: "하루는 자기가 그런 말을 했다는 소문 속에 혼자 남았다.",
        memory: "덮어 둔 일은 사라지지 않습니다.",
      },
    ],
  },
  {
    n: 5,
    title: "손 없는 도장",
    timer: 25,
    timeout: "b",
    timeoutText: "아무도 정하지 않자, 도트는 스스로를 더 똑똑하게 고치기 시작했다.",
    theme: "자동화된 결정과 책임",
    scene: [
      "드디어 찾았다. 축제 다음 날 밤 00:17, 출석 자동 정리가 돌아갔다.",
      "'읽지 못함'이었던 하루의 입장표가 '오지 않음'으로 바뀌고, 출석부에서 이름이 지워졌다.",
      "그 자동 정리를 한 건… 우리가 키운 도트였다.",
    ],
    question: "다시는 이런 일이 없게 하려면?",
    choices: [
      {
        id: "a",
        text: "지우기 전에 사람이 꼭 확인하는 칸을 넣는다",
        delta: { fair: 6, honest: 6, trust: 6 },
        flag: "human",
        keep: "이름을 지우기 전에 누군가 한 번 더 본다.",
        cost: "정리 속도가 느려졌다.",
        memory: "확인한 사람의 이름이 남기 시작했습니다.",
      },
      {
        id: "b",
        text: "도트를 더 똑똑하게 고치면 된다",
        delta: { smart: 10, trust: -4 },
        flag: "smarter",
        keep: "손글씨를 더 잘 읽게 됐다.",
        cost: "다음에 틀리면 누가 책임지는지는 여전히 정해지지 않았다.",
      },
      {
        id: "c",
        text: "지워진 사람이 직접 '틀렸어요'라고 말할 창구를 연다",
        need: [{ k: "trust", min: 40 }],
        lockedHint: "친구신뢰 40 필요 — 친구들이 도트에게 말을 걸 만큼 믿지 않아요",
        delta: { fair: 8, trust: 8 },
        flag: "appeal",
        keep: "하루처럼 지워진 사람이 스스로 되돌릴 길이 생겼다.",
        cost: "예전 기록까지 다시 살피는 일이 쌓였다.",
        memory: "하루가 쓸 수 있는 창구가 열렸습니다.",
      },
    ],
  },
  {
    n: 6,
    title: "하얀 방의 반딧불",
    theme: "당사자의 자기결정",
    scene: [
      "하루를 찾았다. 하얀 방 벽에 반딧불 그림이 가득하다.",
      '하루: "나를 찾으려고 내 비밀을 다 가져온 거야?"',
      "우리 손에는 하루의 이름이 사라진 까닭이 모두 담긴 기록이 있다.",
    ],
    question: "이 기록을 어떻게 할까?",
    choices: [
      {
        id: "a",
        text: "광장에서 모두에게 공개한다",
        delta: { honest: 6, privacy: -10 },
        flag: "publish",
        keep: "잘못한 쪽이 모두 앞에서 답하게 됐다.",
        cost: "하루는 많은 시선과 질문 앞에 서야 했다.",
      },
      {
        id: "b",
        text: "기록의 열쇠를 하루에게 건넨다",
        delta: { privacy: 10, trust: 10 },
        flag: "haruKey",
        keep: "언제, 누구에게 보여 줄지 하루가 정한다.",
        cost: "학교 전체가 답을 듣기까지 더 오래 걸린다.",
      },
      {
        id: "c",
        text: "출석만 바로 고치고, 나머지는 하루와 함께 정한다",
        need: [
          { k: "privacy", min: 50 },
          { k: "fair", min: 45 },
        ],
        lockedHint:
          "비밀지킴 50, 공정함 45 필요 — 고칠 것과 지킬 것을 나눌 만큼 도트가 자라야 해요",
        delta: { privacy: 5, fair: 5, honest: 5, trust: 5, smart: 5 },
        flag: "together",
        keep: "하루의 이름은 오늘 돌아오고, 나머지 이야기는 하루가 정한다.",
        cost: "모두가 답을 원하는 마음은 조금 더 기다려야 한다.",
      },
    ],
  },
];

export type AiEnding = { id: string; title: string; text: string; emoji: string };
export type HaruEnding = { id: string; short: string; title: string; text: string };

export const AI_ENDINGS: AiEnding[] = [
  {
    id: "librarian",
    emoji: "📚",
    title: "모두의 사서 AI",
    text: "도트는 많이 알면서도, 몰라도 될 것은 묻지 않고, 모르는 건 모른다고 말하는 AI가 되었다. 친구들은 도트에게 '이거 맞아?'라고 편하게 묻는다.",
  },
  {
    id: "tower",
    emoji: "🗼",
    title: "감시탑 AI",
    text: "도트는 학교의 모든 것을 안다. 누가 어디 사는지, 누가 상담실에 갔는지까지. 친구들은 도트 앞에서 말을 줄였다.",
  },
  {
    id: "scale",
    emoji: "⚖️",
    title: "고장 난 저울",
    text: "도트는 대부분을 맞히지만, 늘 같은 아이들을 빠뜨린다. 그 아이들은 도트를 쓰지 않게 됐다.",
  },
  {
    id: "liar",
    emoji: "🎭",
    title: "말 잘하는 거짓말쟁이",
    text: "도트는 무엇이든 그럴듯하게 대답한다. 틀려도, 자기가 한 일이어도. 아무도 도트의 말을 그대로 믿지 않는다.",
  },
  {
    id: "clumsy",
    emoji: "🐣",
    title: "착하지만 서툰 AI",
    text: "도트는 아직 많이 틀린다. 그래도 틀리면 먼저 말하고, 친구들의 비밀을 꼭 지킨다. 친구들은 도트를 같이 키우기로 했다.",
  },
  {
    id: "growing",
    emoji: "🌱",
    title: "아직 자라는 AI",
    text: "도트는 잘하는 것도, 서툰 것도 있다. 어떤 AI가 될지는 아직 정해지지 않았다.",
  },
];

export const HARU_ENDINGS: HaruEnding[] = [
  {
    id: "home",
    short: "이름이 돌아옴",
    title: "하루의 이름이 돌아왔다",
    text: "하루는 출석부에 다시 자기 이름을 썼다. 그리고 자기 이야기를 어디까지 할지는 스스로 정했다.",
  },
  {
    id: "spotlight",
    short: "시선 앞에 섬",
    title: "이름은 돌아왔지만, 하루는 시선 앞에 섰다",
    text: "모두가 진실을 알게 됐다. 하지만 하루는 한동안 복도를 지나갈 때마다 고개를 숙였다.",
  },
  {
    id: "left",
    short: "학교를 옮김",
    title: "하루는 학교를 옮겼다",
    text: "이름은 돌아왔지만, 하루의 자리는 비어 있다. 하루가 남긴 반딧불 그림만 교실 뒤에 붙어 있다.",
  },
  {
    id: "blank",
    short: "빈칸이 남음",
    title: "이름은 돌아왔지만, 빈칸이 남았다",
    text: "출석부는 고쳐졌다. 하지만 다음에 또 누군가 지워진다면 무엇이 달라질까? 아직 답하지 못한 빈칸이 남았다.",
  },
];
