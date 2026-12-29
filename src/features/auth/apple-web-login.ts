import { randomUUID } from "expo-crypto";
import { openAuthSessionAsync } from "expo-web-browser";

// Android용 Apple 로그인. Apple이 Android SDK를 제공하지 않아 브라우저에서 로그인하고,
// functions/login/app.ts가 결과를 앱으로 돌려줍니다. 서버에는 웹과 같은 인가 코드를 보냅니다.
const redirectUri = "https://x23hash.blog/login/app";
const returnUrl = "x23hash://apple-login";

export async function appleWebLogin() {
  const state = randomUUID();
  // 앱 주소는 다른 앱이 가로챌 수 있어, 이 값을 모르면 코드를 쓰지 못하게 서버가 토큰과 대조합니다.
  const nonce = randomUUID();
  const query = new URLSearchParams({
    client_id: process.env.EXPO_PUBLIC_APPLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "query",
    state,
    nonce,
  });
  const result = await openAuthSessionAsync(
    `https://appleid.apple.com/auth/authorize?${query}`,
    returnUrl,
  );
  if (result.type !== "success") throw new Error("apple login canceled");
  const params = new URL(result.url).searchParams;
  if (params.get("state") !== state) throw new Error("state mismatch");
  // 사용자가 Apple 화면에서 취소하면 user_cancelled_authorize가 옵니다.
  const code = params.get("code");
  if (!code) throw new Error(params.get("error") ?? "apple login failed");
  return { code, redirectUri, nonce };
}
