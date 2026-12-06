// 게시글 도메인 계약. 피드·상세·MY·글쓰기가 함께 쓰는 서버 모델의 소유 위치입니다.
// (frontend-architecture의 "공유 게시글 모델 소유 위치" 결정 — story-feed 스펙 2026-11-07 기록 참조)
export type PostView = {
  id: string; // 불투명 문자열. 숫자로 변환하면 값이 깨집니다.
  body: string;
  publishedAt: string;
  visibility: "PUBLIC" | "SUSPENDED";
  isMine: boolean;
  shareUrl: string;
  reactionCount: number;
  reacted: boolean;
  // 수정한 적이 없으면 null입니다.
  updatedAt?: string | null;
  // 배경 없이 등록된 글(2026-12-06 이전 글 포함)은 null이고, 화면은 글 ID로 프리셋을 정합니다.
  background?: PostBackground | null;
};

// 서버가 저장하는 배경. 프리셋 ID는 "01"–"06" 문자열이고, 사진 주소는 업로드 API가 준 값입니다.
export type PostBackground =
  | { type: "preset"; presetId: string }
  | { type: "photo"; imageUrl: string };

export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type ReportReason = "PRIVACY" | "ABUSE" | "SPAM" | "OTHER";
