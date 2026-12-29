// Cloudflare Pages Functions. 피드·글 상세·약관의 정적 HTML에 접속 시점의 글 내용을 넣습니다.
// 앱 코드를 실행하지 않는 검색·광고 심사 봇도 사용자와 같은 글을 읽게 하기 위한 것입니다(2026-12-25).
// 실행할 주소는 public/_routes.json에서 정합니다. 앱이 켜지면 src/app/_layout.tsx가 넣은 내용을 지웁니다.
import { homeTitle, pageTitle, storyTitle } from "../src/lib/page-title.ts";
import {
  adScript,
  ApiFailure,
  article,
  escapeHtml,
  footer,
  isLong,
  read,
  site,
  stamp,
  type Post,
} from "./_shared.ts";
import { sitePage } from "./_site.ts";

type Legal = { version: string; effectiveAt: string; body: string };
type Content = { html: string; ads: boolean; title: string; path: string };

// 주소에 맞는 내용을 만듭니다. 내용을 넣지 않는 주소는 null입니다.
export async function contentFor(pathname: string): Promise<Content | null> {
  const [first, id, ...rest] = pathname.split("/").filter(Boolean);
  if (rest.length > 0) return null;
  if (!first) {
    const { items } = await read<{ items: Post[] }>("/posts");
    if (items.length === 0) return null;
    return {
      html: items.map((post) => article(post, true)).join(""),
      ads: true,
      title: homeTitle,
      path: "/",
    };
  }
  if (!id) return null;
  if (first === "stories") {
    const post = await read<Post>(`/posts/${encodeURIComponent(id)}`);
    // 한두 줄짜리 글 하나뿐인 화면은 "가치가 낮은 콘텐츠"로 보일 수 있어 광고 스크립트를 넣지 않습니다(2026-12-29).
    return {
      html: article(post, false),
      ads: isLong(post),
      title: storyTitle(stamp(post.publishedAt)),
      path: `/stories/${encodeURIComponent(post.id)}`,
    };
  }
  if (first === "legal" && (id === "terms" || id === "privacy")) {
    const legal = await read<Legal>(`/legal/documents/${id.toUpperCase()}`);
    return {
      html: `<article><p>${escapeHtml(legal.body)}</p></article>`,
      ads: false,
      title: pageTitle(`/legal/${id}`),
      path: `/legal/${id}`,
    };
  }
  return null;
}

const style = `#prerender{position:fixed;inset:0;z-index:1;overflow:auto;background:#12110F;color:#F0E8D9;font:15px/1.7 serif}
#prerender>*{max-width:432px;margin:0 auto;padding:24px}
#prerender p{margin:10px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
#prerender time,#prerender footer{font:12px/1.5 sans-serif;color:#B0A89A}
#prerender a{color:inherit;text-decoration:none}`;
export const inject = (page: string, { html, ads, title, path }: Content) =>
  page
    .replace(/(<title[^>]*>)[^<]*/, (_, tag: string) => `${tag}${escapeHtml(title)}`)
    .replace(
      "</head>",
      () =>
        `<link rel="canonical" href="${site}${path}"/><style>${style}</style>${ads ? adScript : ""}</head>`,
    )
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
  const { pathname } = new URL(request.url);
  const made = await sitePage(pathname);
  if (made) return made;
  // 내용이 매번 달라지므로 정적 파일 기준의 304 응답을 받지 않게 조건부 헤더를 뺍니다.
  const plain = new Request(request);
  plain.headers.delete("If-None-Match");
  plain.headers.delete("If-Modified-Since");
  const [page, content] = await Promise.all([
    next(plain),
    contentFor(pathname).catch((cause: unknown) => cause),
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
