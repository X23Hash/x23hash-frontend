import { AuthRequest, exchangeCodeAsync } from "expo-auth-session";
import { randomUUID } from "expo-crypto";
import type { IdTokenLogin } from "./api/auth-api";

// iOS용 Google 로그인. Google의 iOS SDK는 Expo·Firebase와 함께 링크되지 않아(account-access.md
// 2026-12-28) 시스템 로그인 창으로 직접 요청합니다. 클라이언트 ID는 공개 식별자입니다.
const id = "806165224179-iit2uc4u69fflol4eapn9kaj9nlg8q1n";
const clientId = `${id}.apps.googleusercontent.com`;
const redirectUri = `com.googleusercontent.apps.${id}:/oauthredirect`;
const discovery = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
};

export async function googleLogin(): Promise<IdTokenLogin> {
  const nonce = randomUUID();
  const request = new AuthRequest({
    clientId,
    redirectUri,
    scopes: ["openid"],
    extraParams: { nonce, prompt: "select_account" },
  });
  const result = await request.promptAsync(discovery);
  if (result.type === "cancel" || result.type === "dismiss")
    throw new Error("google login canceled");
  if (result.type !== "success") throw new Error("google login failed");
  const { idToken } = await exchangeCodeAsync(
    {
      clientId,
      redirectUri,
      code: result.params.code,
      extraParams: { code_verifier: request.codeVerifier ?? "" },
    },
    discovery,
  );
  if (!idToken) throw new Error("google login returned no id token");
  return { idToken, nonce };
}
