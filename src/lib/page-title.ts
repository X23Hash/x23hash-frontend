// 웹 탭·검색 결과 제목. 앱 화면과 서버(functions/)가 같은 제목을 쓰도록 한곳에 둡니다.
// 제목은 GA의 page_title로도 나가므로 글 본문을 넣지 않습니다.
export const homeTitle = "X23# - 보내지 못한 마음을 익명으로 남기는 곳";

const titles: Record<string, string> = {
  "/": homeTitle,
  "/legal/terms": "이용약관 | X23#",
  "/legal/privacy": "개인정보 처리방침 | X23#",
};

export const pageTitle = (pathname: string) => titles[pathname] ?? "X23#";

// stamp는 화면에 보이는 작성 시각입니다("2026.11.26. 14:58").
export const storyTitle = (stamp: string) => `${stamp}에 남겨진 마음 | X23#`;
