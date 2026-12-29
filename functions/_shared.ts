// functions/의 여러 파일이 함께 쓰는 것들입니다. onRequest를 내보내지 않으므로 주소가 생기지 않습니다.
const api = "https://api-tomyx.rhkr8521.com/api/v1";

// 검색에 등록할 대표 주소입니다. x23hash.pages.dev로 들어와도 이 주소를 가리킵니다.
export const site = "https://x23hash.blog";

// 애드센스 스크립트는 글이 충분히 들어간 화면에만 넣습니다(콘텐츠 없는 화면의 광고 코드 금지).
export const adScript =
  '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7852686380701127" crossorigin="anonymous"></script>';

// 글 하나만 있는 화면은 이 길이(공백 포함)부터 광고 스크립트를 넣고 사이트맵에 올립니다.
const minBodyLength = 100;
export const isLong = (post: Post) => post.body.trim().length >= minBodyLength;

export type Post = {
  id: string;
  body: string;
  publishedAt: string;
  updatedAt?: string | null;
};

export const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

// 서버는 UTC로 돌아서 화면과 같은 한국 시각 표기로 바꿉니다("2026.11.26. 14:58").
export const stamp = (iso: string) =>
  new Date(iso)
    .toLocaleString("sv-SE", {
      timeZone: "Asia/Seoul",
      dateStyle: "short",
      timeStyle: "short",
    })
    .replace(/^(\d+)-(\d+)-(\d+) /, "$1.$2.$3. ");

export const article = (post: Post, link: boolean) => {
  const body = `<p>${escapeHtml(post.body)}</p>`;
  return `<article><time datetime="${escapeHtml(post.publishedAt)}">${stamp(post.publishedAt)}</time>${
    link ? `<a href="/stories/${encodeURIComponent(post.id)}">${body}</a>` : body
  }</article>`;
};

export const footer =
  '<footer><a href="/about">서비스 소개</a> · <a href="/topics">주제별 마음</a> · <a href="/legal/terms">이용약관</a> · <a href="/legal/privacy">개인정보 처리방침</a></footer>';

export class ApiFailure extends Error {
  status: number;
  constructor(status: number) {
    super(`API ${status}`);
    this.status = status;
  }
}

export async function read<T>(path: string): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    signal: AbortSignal.timeout(3000),
    // 접속마다 API를 부르지 않도록 성공 응답을 60초 재사용합니다. 내려간 글이 그만큼 더 보일 수 있습니다.
    cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 60, "300-599": 0 } },
  } as RequestInit);
  if (!response.ok) throw new ApiFailure(response.status);
  return ((await response.json()) as { result: T }).result;
}
