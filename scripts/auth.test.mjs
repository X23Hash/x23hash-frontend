import assert from "node:assert/strict";
import { test } from "node:test";

const api = await import("../src/features/auth/api/auth-api.ts");
process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = "google-id";
const oauth = await import("../src/features/auth/web-oauth.ts");

function mockFetch(handler) {
  globalThis.fetch = async (url, options) => handler(url, options);
}

test("api unwraps the ApiResponse envelope and sends the right body", async () => {
  let captured;
  mockFetch(async (url, options) => {
    captured = { url, body: JSON.parse(options.body) };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        isSuccess: true,
        code: "OK",
        message: "",
        result: { accessToken: "a", refreshToken: "r" },
      }),
    };
  });
  const pair = await api.refreshTokens("old-token");
  assert.deepEqual(pair, { accessToken: "a", refreshToken: "r" });
  assert.ok(captured.url.endsWith("/api/v1/auth/token/refresh"));
  assert.deepEqual(captured.body, { refreshToken: "old-token" });
});

test("api errors carry the server code and message", async () => {
  mockFetch(async () => ({
    ok: false,
    status: 401,
    json: async () => ({
      isSuccess: false,
      code: "AUTH4011",
      message: "유효하지 않은 리프레시 토큰입니다.",
    }),
  }));
  await assert.rejects(api.refreshTokens("bad"), (error) => {
    assert.equal(error.code, "AUTH4011");
    assert.equal(error.status, 401);
    return true;
  });
  mockFetch(async () => {
    throw new TypeError("network down");
  });
  await assert.rejects(api.logoutServer("any"), (error) => {
    assert.equal(error.code, "NETWORK");
    return true;
  });
});

test("authorize urls match each provider and carry verifiable state", () => {
  const storage = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  globalThis.location = { origin: "https://x23hash.test", href: "" };
  // 클라이언트 ID가 있는 공급자만 켜집니다.
  assert.equal(oauth.webReady("google"), true);
  assert.equal(oauth.webReady("apple"), false);
  for (const [provider, endpoint, scope] of [
    ["kakao", "https://kauth.kakao.com/oauth/authorize", "openid"],
    ["google", "https://accounts.google.com/o/oauth2/v2/auth", "openid"],
    // scope를 넣으면 Apple이 POST로만 돌려줘 정적 웹에서 받을 수 없습니다.
    ["apple", "https://appleid.apple.com/auth/authorize", null],
  ]) {
    const url = new URL(oauth.buildAuthorizeUrl(provider, "my"));
    assert.equal(url.origin + url.pathname, endpoint);
    assert.equal(url.searchParams.get("scope"), scope);
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("redirect_uri"), "https://x23hash.test/login");
    // 보관된 state와 일치하면 공급자와 next 키를 복원하고, 일치하지 않으면 거부합니다.
    assert.deepEqual(oauth.consumeState(url.searchParams.get("state")), {
      provider,
      next: "my",
    });
  }
  oauth.buildAuthorizeUrl("kakao");
  assert.equal(oauth.consumeState("forged.kakao."), null);
  assert.equal(oauth.consumeState(undefined), null);
});

test("each provider logs in through its own endpoint", async () => {
  const calls = [];
  mockFetch(async (url, options) => {
    calls.push([new URL(url).pathname, JSON.parse(options.body)]);
    return {
      ok: true,
      status: 200,
      json: async () => ({ isSuccess: true, code: "OK", message: "", result: {} }),
    };
  });
  await api.loginWithCode("google", {
    code: "c",
    redirectUri: "https://x23hash.test/login",
  });
  await api.loginWithIdToken("apple", {
    idToken: "t",
    nonce: "n",
    authorizationCode: "a",
  });
  assert.deepEqual(calls, [
    [
      "/api/v1/auth/login/google/code",
      { code: "c", redirectUri: "https://x23hash.test/login" },
    ],
    [
      "/api/v1/auth/login/apple",
      { idToken: "t", nonce: "n", authorizationCode: "a" },
    ],
  ]);
});
