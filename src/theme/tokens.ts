import { Platform } from "react-native";

// v0.2 디자인 토큰(Dev v0.2 · E, 컬렉션 TMX Night). 원본은 UI 페이지 00-A입니다.
export const tokens = {
  background: "#12110F", // color/canvas
  surface: "#201E1A",
  raised: "#2E2B26",
  line: "#454038",
  selected: "#817D74",
  muted: "#B0A89A",
  text: "#F6F2E8",
  accent: "#E0B96A",
  danger: "#FF5A4F",
  reaction: "#FF415A", // 공감한 하트(Reaction Button, State=Selected)
  storyText: "#F0E8D9", // 피드·시트 본문, 날짜, 서명
  inkShade: "#0D0A08", // 먹빛 그라데이션 오버레이
  serif: "MaruBuri",
  serifBold: "MaruBuri-SemiBold",
  sans: "Pretendard",
  sansMedium: "Pretendard-Medium",
  sansBold: "Pretendard-SemiBold",
  gutter: 24,
  maxWidth: 480,
} as const;

// 하단 내비(48pt)의 아래 여백. 시안은 홈 인디케이터 영역에 6pt 겹쳐 놓습니다.
// Android는 시스템 내비게이션 바(버튼 3개면 48dp)에 버튼이 있어 겹치지 않게 그 위로 띄웁니다.
export const tabBarBottom = (bottomInset: number) =>
  Platform.OS === "android" ? bottomInset + 12 : Math.max(bottomInset - 6, 16);

// 텍스트 스타일 11종. 행간은 시안의 비율을 px로 환산한 값입니다.
export const type = {
  // 문서(E)는 SemiBold로 적지만 UI 시안의 제목은 Regular 굵기로 그려져 있어 시안을 따릅니다.
  heading: { fontFamily: tokens.serif, fontSize: 24, lineHeight: 35 },
  subhead: { fontFamily: tokens.serifBold, fontSize: 15, lineHeight: 22.5 },
  body: { fontFamily: tokens.serif, fontSize: 15, lineHeight: 25.5 },
  choiceSerif: { fontFamily: tokens.serif, fontSize: 15, lineHeight: 21 },
  note: { fontFamily: tokens.serif, fontSize: 16, lineHeight: 30 },
  dialogTitle: { fontFamily: tokens.sansBold, fontSize: 18, lineHeight: 25 },
  choice: { fontFamily: tokens.sans, fontSize: 15, lineHeight: 21 },
  button: { fontFamily: tokens.sansMedium, fontSize: 15, lineHeight: 18 },
  guide: { fontFamily: tokens.sans, fontSize: 13, lineHeight: 19.5 },
  caption: { fontFamily: tokens.sans, fontSize: 12, lineHeight: 18 },
  micro: { fontFamily: tokens.sansMedium, fontSize: 11, lineHeight: 16.5 },
} as const;
