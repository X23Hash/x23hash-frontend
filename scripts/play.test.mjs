import assert from "node:assert/strict";
import { test } from "node:test";

const { playHref } = await import("../src/features/play/play-href.ts");
const { tokenTimeLeft } = await import("../src/features/auth/token-time.ts");
const jwt = (payload) =>
  `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("play link carries the access token only in the hash", () => {
  assert.equal(
    playHref("https://play.x23hash.blog/", "a.b-c_d"),
    "https://play.x23hash.blog/?from=app#t=a.b-c_d",
  );
  assert.equal(
    playHref("https://play.x23hash.blog", null),
    "https://play.x23hash.blog/?from=app",
  );
});

test("token time left reads exp and treats unreadable tokens as expired", () => {
  assert.equal(tokenTimeLeft(jwt({ exp: 1000 }), 400_000), 600_000);
  assert.equal(tokenTimeLeft(jwt({ exp: 100 }), 400_000), 0);
  assert.equal(tokenTimeLeft(jwt({ sub: "1" })), 0);
  assert.equal(tokenTimeLeft("broken"), 0);
});
