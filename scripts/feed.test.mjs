import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headToDrop, keepBehind, trimAt } from '../src/features/feed/scroll-controls.ts';
import { createMockFeed } from '../src/features/feed/api/mock-feed.ts';

test('mock pagination has 60 distinct stories and a terminal cursor', async () => {
  const fetch = createMockFeed('normal', 0);
  const signal = new AbortController().signal;
  let cursor = 0;
  const ids = [];
  do { const page = await fetch(cursor, signal); ids.push(...page.items.map(x => x.id)); cursor = page.next; } while (cursor !== null);
  assert.equal(ids.length, 60); assert.equal(new Set(ids).size, 60);
});
test('initial and pagination errors recover with the same cursor', async () => {
  for (const [scenario, cursor] of [['error', 0], ['pagination-error', 20]]) {
    const fetch = createMockFeed(scenario, 0);
    const signal = new AbortController().signal;
    await assert.rejects(fetch(cursor, signal));
    const page = await fetch(cursor, signal);
    assert.equal(page.items.length, 20);
    assert.equal(page.items[0].id, `mock-${cursor}`);
  }
});
test('empty, long text and cancellation remain distinct', async () => {
  const controller = new AbortController();
  assert.deepEqual(await createMockFeed('empty', 0)(0, controller.signal), { items: [], next: null });
  assert.ok((await createMockFeed('long-text', 0)(0, controller.signal)).items[0].body.split('\n\n').length === 12);
  const loading = createMockFeed('loading')(0, controller.signal);
  controller.abort();
  await assert.rejects(loading, /aborted/);
  await assert.rejects(createMockFeed('normal')(0, controller.signal), /aborted/);
});

test('long scrolling drops passed stories but keeps a stretch behind', () => {
  assert.equal(headToDrop(0), 0);
  assert.equal(headToDrop(trimAt - 1), 0);
  assert.equal(headToDrop(trimAt), trimAt - keepBehind);
  // 덜어 낸 뒤의 위치는 keepBehind번째라 바로 다시 덜어 내지 않습니다.
  assert.equal(headToDrop(trimAt - headToDrop(trimAt)), 0);
});
