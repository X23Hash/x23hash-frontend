// 앱 화면이 아닌 읽을거리 페이지입니다: 서비스 소개(/about), 주제별 마음(/topics), 사이트맵.
// 완성된 HTML을 그대로 보내 앱 번들이 필요 없습니다. 피드에는 끼어들지 않습니다.
import {
  adScript,
  article,
  escapeHtml,
  footer,
  isLong,
  read,
  site,
  type Post,
} from "./_shared.ts";
import { topics, type Topic } from "./_topics.ts";

const style = `body{margin:0;background:#12110F;color:#F0E8D9;font:15px/1.7 "MaruBuri",serif;word-break:keep-all;overflow-wrap:anywhere}
header,main,footer{max-width:432px;margin:0 auto;padding:24px}
a{color:inherit}
header a{font-weight:600;text-decoration:none}
h1{font-size:24px;line-height:1.45;font-weight:400;margin:16px 0 24px}
h2{font-size:17px;line-height:1.5;margin:40px 0 8px}
p{margin:0 0 14px}
article{padding:24px 0;border-top:1px solid #454038}
article p{margin:10px 0 0;white-space:pre-wrap}
article a{text-decoration:none}
time,footer,.note{font:12px/1.6 sans-serif;color:#B0A89A}
footer a{text-decoration:none}
.closing{padding-top:24px;border-top:1px solid #454038}
.go{display:inline-block;margin:8px 0;padding:10px 18px;border:1px solid #817D74;border-radius:999px;text-decoration:none;font:15px/1.4 sans-serif}`;

const page = (
  path: string,
  title: string,
  description: string,
  main: string,
  ads = false,
) => `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} | X23#</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${site}${path}"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="X23#"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:image" content="${site}/og.png">
<style>${style}</style>${ads ? adScript : ""}</head><body><header><a href="/">X23#</a></header><main><h1>${escapeHtml(title)}</h1>${main}</main>${footer}</body></html>`;

const about = page(
  "/about",
  "보내지 못한 마음을 익명으로 남기는 곳",
  "X23#은 헤어진 사람에게 하지 못한 말을 익명으로 남기고, 다른 사람의 마음에 조용히 공감하는 서비스예요.",
  `<p>X23#은 헤어진 사람에게 하지 못한 말을 익명으로 남기는 서비스예요. 다시 연락하기에는 늦었고 혼자 갖고 있기에는 무거운 말을, 상대에게 보내는 대신 이곳에 내려놓을 수 있어요.</p>
<h2>이렇게 쓰는 곳이에요</h2>
<p>첫 화면에서는 다른 사람들이 남긴 마음을 한 장씩 넘겨 읽을 수 있어요. 읽기만 할 때는 로그인이 필요 없어요. 비슷한 마음을 만나면 공감을 남길 수 있고, 직접 글을 쓸 수도 있어요. 공감과 글쓰기는 로그인한 뒤에 할 수 있어요.</p>
<p>댓글은 없어요. 누군가의 이별에 조언하거나 평가하기보다, 읽었다는 것만 조용히 전하는 곳이었으면 해서요.</p>
<h2>익명은 이렇게 지켜요</h2>
<p>글에는 이름도 프로필도 표시되지 않아요. 카카오로 로그인해도 이름, 이메일, 닉네임, 프로필 사진은 받지 않아요. 다만 신고 처리와 법에 따른 요청에 대응하기 위해 글과 계정의 연결 정보는 보관해요. 자세한 내용은 <a href="/legal/privacy">개인정보 처리방침</a>에 있어요.</p>
<h2>함께 지키는 약속</h2>
<p>글 속의 상대방도 보호받아야 해요. 실명, 연락처, SNS 계정처럼 누군가를 알아볼 수 있는 정보는 쓸 수 없어요. 위협, 혐오 표현, 연락을 강요하는 내용도 올릴 수 없어요. 문제가 있는 글은 누구나 신고할 수 있고, 운영자가 24시간 안에 검토하는 것을 원칙으로 해요.</p>
<h2>마음이 너무 힘든 날에는</h2>
<p>글로 내려놓기 어려울 만큼 힘들다면 혼자 견디지 마세요. 자살예방 상담전화 <a href="tel:109">109</a>에서 24시간 이야기를 들어 줘요.</p>
<h2>만드는 사람들</h2>
<p>X23#은 모트 스튜디오가 만들고 운영해요. 문의 메일은 <a href="/legal/terms">이용약관</a>의 마지막 조항에 있어요.</p>
<p><a class="go" href="/topics">주제별 마음 읽기</a></p>`,
);

const topicList = page(
  "/topics",
  "주제별 마음",
  "X23#에 남겨진 글을 계절, 장소, 미안함, 보내지 못한 답장 같은 주제로 골라 모았어요.",
  `<p>X23#에 남겨진 글을 주제별로 골라 모았어요. 오늘 마음과 가까운 곳부터 읽어 보세요.</p>${topics
    .map(
      ({ slug, title, description }) =>
        `<article><a href="/topics/${slug}"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(description)}</p></a></article>`,
    )
    .join("")}`,
);

async function topicPage(topic: Topic) {
  const found = await Promise.all(
    topic.posts.map((id) => read<Post>(`/posts/${id}`).catch(() => null)),
  );
  const posts = found.filter((post) => post !== null);
  const others = topics.filter(({ slug }) => slug !== topic.slug);
  return page(
    `/topics/${topic.slug}`,
    topic.title,
    topic.description,
    `${topic.intro.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}${posts
      .map((post) => article(post, true))
      .join("")}<div class="closing"><p>${escapeHtml(topic.closing)}</p><p><a class="go" href="/">다른 마음 읽어보기</a></p><h2>다른 주제</h2>${others
      .map(({ slug, title }) => `<p><a href="/topics/${slug}">${escapeHtml(title)}</a></p>`)
      .join("")}</div>`,
    // 글을 거의 읽지 못했으면(API 장애 등) 광고를 넣지 않습니다.
    posts.length >= 5,
  );
}

// 피드를 끝까지 읽어 긴 글만 올립니다. 짧은 글은 피드와 주제별 마음에서 읽을 수 있습니다.
async function sitemap() {
  const pages = ["/", "/about", "/topics", ...topics.map(({ slug }) => `/topics/${slug}`)];
  const stories = new Map<string, string>();
  let cursor: string | null = null;
  let complete = false;
  try {
    // 무료 요금제의 요청당 하위 요청 한도(50회) 안에서 멈춥니다. 50개씩 최대 2,000개입니다.
    for (let count = 0; count < 40 && !complete; count += 1) {
      const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const feed: { items: Post[]; nextCursor: string | null; hasMore: boolean } =
        await read(`/posts?limit=50${query}`);
      for (const post of feed.items)
        if (isLong(post)) stories.set(post.id, post.updatedAt ?? post.publishedAt);
      cursor = feed.nextCursor;
      complete = !feed.hasMore || !cursor;
    }
  } catch {
    // API가 실패해도 읽은 만큼은 알려 줍니다.
  }
  const urls = [
    ...pages.map((path) => `<url><loc>${site}${path}</loc></url>`),
    ...[...stories].map(
      ([id, at]) =>
        `<url><loc>${site}/stories/${encodeURIComponent(id)}</loc><lastmod>${escapeHtml(at)}</lastmod></url>`,
    ),
  ];
  return {
    complete,
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("\n")}</urlset>`,
  };
}

async function sitemapResponse() {
  // 한 번 만들 때 API를 수십 번 부르므로, 요청이 몰려도 1시간에 한 번만 만들도록 저장해 둡니다.
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = `${site}/sitemap.xml`;
  const saved = await cache?.match(key);
  if (saved) return saved;
  const { complete, xml } = await sitemap();
  const response = new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": `public, max-age=${complete ? 3600 : 60}`,
    },
  });
  await cache?.put(key, response.clone());
  return response;
}

// 여기서 만드는 주소가 아니면 null입니다.
export async function sitePage(pathname: string): Promise<Response | null> {
  if (pathname === "/sitemap.xml") return sitemapResponse();
  const [first, slug, ...rest] = pathname.split("/").filter(Boolean);
  let html: string | null = null;
  if (first === "about" && !slug) html = about;
  else if (first === "topics" && !slug) html = topicList;
  else if (first === "topics" && rest.length === 0) {
    const topic = topics.find((item) => item.slug === slug);
    if (topic) html = await topicPage(topic);
  }
  return (
    html &&
    new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } })
  ) as Response | null;
}
