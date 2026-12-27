// Cloudflare Pages Functions. 피드·글 상세·약관의 정적 HTML에 접속 시점의 글 내용을 넣습니다.
// 앱 코드를 실행하지 않는 검색·광고 심사 봇도 사용자와 같은 글을 읽게 하기 위한 것입니다(2026-12-25).
// 실행할 주소는 public/_routes.json에서 정합니다. 앱이 켜지면 src/app/_layout.tsx가 넣은 내용을 지웁니다.
const api = "https://api-tomyx.rhkr8521.com/api/v1";

// 애드센스 스크립트는 글이 실제로 들어간 피드·글 상세에만 넣습니다(콘텐츠 없는 화면의 광고 코드 금지).
const adScript =
  '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7852686380701127" crossorigin="anonymous"></script>';

type Post = { id: string; body: string; publishedAt: string };
type Legal = { version: string; effectiveAt: string; body: string };
type Content = { html: string; ads: boolean };

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

// 서버는 UTC로 돌아서 화면과 같은 한국 시각 표기로 바꿉니다("2026.11.26. 14:58").
const stamp = (iso: string) =>
  new Date(iso)
    .toLocaleString("sv-SE", {
      timeZone: "Asia/Seoul",
      dateStyle: "short",
      timeStyle: "short",
    })
    .replace(/^(\d+)-(\d+)-(\d+) /, "$1.$2.$3. ");

const article = (post: Post, link: boolean) => {
  const body = `<p>${escapeHtml(post.body)}</p>`;
  return `<article><time datetime="${escapeHtml(post.publishedAt)}">${stamp(post.publishedAt)}</time>${
    link ? `<a href="/stories/${encodeURIComponent(post.id)}">${body}</a>` : body
  }</article>`;
};

class ApiFailure extends Error {
  status: number;
  constructor(status: number) {
    super(`API ${status}`);
    this.status = status;
  }
}

async function read<T>(path: string): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    signal: AbortSignal.timeout(3000),
    // 접속마다 API를 부르지 않도록 성공 응답을 60초 재사용합니다. 내려간 글이 그만큼 더 보일 수 있습니다.
    cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 60, "300-599": 0 } },
  } as RequestInit);
  if (!response.ok) throw new ApiFailure(response.status);
  return ((await response.json()) as { result: T }).result;
}

// 주소에 맞는 내용을 만듭니다. 내용을 넣지 않는 주소는 null입니다.
export async function contentFor(pathname: string): Promise<Content | null> {
  const [first, id, ...rest] = pathname.split("/").filter(Boolean);
  if (rest.length > 0) return null;
  if (!first) {
    const { items } = await read<{ items: Post[] }>("/posts");
    if (items.length === 0) return null;
    return { html: items.map((post) => article(post, true)).join(""), ads: true };
  }
  if (!id) return null;
  if (first === "stories") {
    const post = await read<Post>(`/posts/${encodeURIComponent(id)}`);
    return { html: article(post, false), ads: true };
  }
  if (first === "legal" && (id === "terms" || id === "privacy")) {
    const legal = await read<Legal>(`/legal/documents/${id.toUpperCase()}`);
    return { html: `<article><p>${escapeHtml(legal.body)}</p></article>`, ads: false };
  }
  return null;
}

const style = `#prerender{position:fixed;inset:0;z-index:1;overflow:auto;background:#12110F;color:#F0E8D9;font:15px/1.7 serif}
#prerender>*{max-width:432px;margin:0 auto;padding:24px}
#prerender p{margin:10px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
#prerender time,#prerender footer{font:12px/1.5 sans-serif;color:#B0A89A}
#prerender a{color:inherit;text-decoration:none}`;
const footer =
  '<footer><a href="/legal/terms">이용약관</a> · <a href="/legal/privacy">개인정보 처리방침</a></footer>';

export const inject = (page: string, { html, ads }: Content) =>
  page
    .replace("</head>", () => `<style>${style}</style>${ads ? adScript : ""}</head>`)
    .replace(
      /<body[^>]*>/,
      (body) => `${body}<div id="prerender"><main>${html}</main>${footer}</div>`,
    );

export async function onRequest({
  request,
  next,
}: {
  request: Request;
  next: (request?: Request) => Promise<Response>;
}): Promise<Response> {
  if (request.method !== "GET") return next();
  // 내용이 매번 달라지므로 정적 파일 기준의 304 응답을 받지 않게 조건부 헤더를 뺍니다.
  const plain = new Request(request);
  plain.headers.delete("If-None-Match");
  plain.headers.delete("If-Modified-Since");
  const [page, content] = await Promise.all([
    next(plain),
    contentFor(new URL(request.url).pathname).catch((cause: unknown) => cause),
  ]);
  if (page.status !== 200 || !page.headers.get("Content-Type")?.includes("text/html"))
    return page;
  // 없거나 내려간 글은 404로 알려 검색에 남지 않게 합니다. 화면의 안내는 앱이 그대로 보여 줍니다.
  if (content instanceof ApiFailure && content.status === 404)
    return new Response(page.body, { status: 404, headers: page.headers });
  // API가 느리거나 실패하면 원래 HTML을 그대로 보내 사이트가 멈추지 않게 합니다.
  if (!content || content instanceof Error) return page;
  const headers = new Headers(page.headers);
  headers.delete("ETag");
  headers.delete("Content-Length");
  return new Response(inject(await page.text(), content as Content), { headers });
}
