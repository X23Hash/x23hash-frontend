import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { onRequest } from '../functions/_middleware.ts';
import { onRequestGet } from '../functions/login/app.ts';

const page = '<html><head><title>X23#</title></head><body><div id="root"></div></body></html>';
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const visit = async (path, reply) => {
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); return reply(); };
  const response = await onRequest({
    request: new Request(`https://x23hash.blog${path}`, { headers: { 'If-None-Match': 'old' } }),
    next: async (request) => {
      assert.equal(request.headers.get('If-None-Match'), null);
      return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: 'x' } });
    },
  });
  return { response, html: await response.text(), calls };
};
const ok = (result) => () => Response.json({ isSuccess: true, result });
const post = { id: '12', body: "안녕 $& <script>alert('x')</script>", publishedAt: '2026-11-26T15:58:47Z' };

test('피드는 글·상세 링크·광고 스크립트를 넣는다', async () => {
  const { response, html } = await visit('/', ok({ items: [post] }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('ETag'), null);
  assert.match(html, /href="\/stories\/12"/);
  assert.match(html, /2026\.11\.27\. 00:58/);
  assert.match(html, /adsbygoogle/);
  assert.match(html, /href="\/legal\/privacy"/);
  assert.match(html, /<title>X23# - /);
  assert.match(html, /rel="canonical" href="https:\/\/x23hash\.blog\/"/);
});
test('글 상세는 100자 이상일 때만 광고 스크립트를 넣고, 제목에 본문을 쓰지 않는다', async () => {
  const short = await visit('/stories/12', ok({ ...post, body: '가'.repeat(99) }));
  assert.ok(!short.html.includes('adsbygoogle'));
  const long = await visit('/stories/12', ok({ ...post, body: '가'.repeat(100) }));
  assert.match(long.html, /adsbygoogle/);
  assert.match(long.html, /<title>2026\.11\.27\. 00:58에 남겨진 마음 \| X23#<\/title>/);
  assert.match(long.html, /rel="canonical" href="https:\/\/x23hash\.blog\/stories\/12"/);
});
test('서비스 소개는 API 없이 열리고 광고가 없다', async () => {
  const { response, html, calls } = await visit('/about', ok(null));
  assert.equal(response.status, 200);
  assert.equal(calls.length, 0);
  assert.match(html, /<h1>보내지 못한 마음/);
  assert.ok(!html.includes('adsbygoogle'));
});
test('주제별 마음은 읽은 글만 보여 주고, 글이 모자라면 광고를 뺀다', async () => {
  const full = await visit('/topics/seasons', ok(post));
  assert.match(full.html, /href="\/stories\/12"/);
  assert.match(full.html, /adsbygoogle/);
  assert.ok(!full.html.includes('<script>alert'));
  const empty = await visit('/topics/seasons', () => new Response('{}', { status: 404 }));
  assert.equal(empty.response.status, 200);
  assert.ok(!empty.html.includes('<article>') && !empty.html.includes('adsbygoogle'));
  assert.equal((await visit('/topics/none', ok(post))).html, page);
});
test('사이트맵은 다음 묶음까지 읽고 긴 글만 올린다', async () => {
  let turn = 0;
  const { html, calls } = await visit('/sitemap.xml', () => {
    turn += 1;
    return ok(turn === 1
      ? { items: [{ ...post, id: '1', body: '가'.repeat(100) }, { ...post, id: '2' }], nextCursor: 'a:b', hasMore: true }
      : { items: [{ ...post, id: '3', body: '가'.repeat(100) }], nextCursor: null, hasMore: false })();
  });
  assert.match(calls[1], /cursor=a%3Ab$/);
  assert.ok(html.includes('/stories/1<') && html.includes('/stories/3<') && !html.includes('/stories/2<'));
  assert.match(html, /x23hash\.blog\/topics\/seasons</);
});
test('사용자가 쓴 글은 태그로 실행되지 않는다', async () => {
  const { html } = await visit('/stories/12', ok(post));
  assert.ok(html.includes('안녕 $&amp; &lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert'));
});
test('약관에는 내용만 넣고 광고 스크립트는 넣지 않는다', async () => {
  const { html, calls } = await visit('/legal/terms', ok({ version: '1', effectiveAt: '', body: '제1조' }));
  assert.match(calls[0], /\/legal\/documents\/TERMS$/);
  assert.match(html, /제1조/);
  assert.ok(!html.includes('adsbygoogle'));
});
test('없는 글은 404, API 장애는 원래 HTML 200이고 둘 다 광고가 없다', async () => {
  const missing = await visit('/stories/9', () => new Response('{}', { status: 404 }));
  assert.equal(missing.response.status, 404);
  assert.equal(missing.html, page);
  for (const reply of [() => new Response('', { status: 500 }), () => { throw new TypeError('down'); }]) {
    const broken = await visit('/', reply);
    assert.equal(broken.response.status, 200);
    assert.equal(broken.html, page);
  }
});
test('빈 피드에는 광고 스크립트를 넣지 않는다', async () => {
  assert.equal((await visit('/', ok({ items: [] }))).html, page);
});

test('Android Apple 로그인 복귀 주소는 정해진 값만 앱으로 넘긴다', async () => {
  const query = new URLSearchParams({ code: `a"><script>'`, state: 's', next: 'x' });
  const html = await onRequestGet({ request: new Request(`https://x23hash.blog/login/app?${query}`) }).text();
  const link = html.match(/href="([^"]*)"/)[1].replaceAll('&amp;', '&');
  assert.ok(link.startsWith('x23hash://apple-login?'));
  const to = new URL(link).searchParams;
  assert.deepEqual([...to], [['code', `a"><script>'`], ['state', 's']]);
  assert.equal(html.match(/<script>/g).length, 1);
});
