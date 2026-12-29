import * as AppleAuthentication from "expo-apple-authentication";
import { randomUUID } from "expo-crypto";
import { Platform } from "react-native";
import {
  loginWithCode,
  loginWithIdToken,
  type LoginResult,
  type Provider,
} from "./api/auth-api";
import { appleWebLogin } from "./apple-web-login";
import { googleLogin } from "./google-login";
import { kakaoNativeLogin, kakaoNativeReady } from "./kakao-native";

// 네이티브(iOS·Android) 로그인. 공급자에게 받은 ID 토큰(Android의 Apple만 인가 코드)을 서버로 보냅니다.
// 웹 번들에는 native-login.web.ts 스텁이 대신 포함됩니다.
const googleClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
// Android가 씁니다. iOS는 번들 ID로 로그인하지만 서버와 콘솔 준비가 끝났다는 표시로 함께 확인합니다.
const appleClientId = process.env.EXPO_PUBLIC_APPLE_CLIENT_ID;

export const nativeReady = (provider: Provider) =>
  provider === "kakao"
    ? kakaoNativeReady()
    : provider === "google"
      ? Boolean(googleClientId)
      : Boolean(appleClientId);

export async function nativeLogin(provider: Provider): Promise<LoginResult> {
  if (provider === "kakao")
    return loginWithIdToken(provider, await kakaoNativeLogin());
  if (provider === "google")
    return loginWithIdToken(provider, await googleLogin());
  if (Platform.OS === "android")
    return loginWithCode(provider, await appleWebLogin());
  const nonce = randomUUID();
  const credential = await AppleAuthentication.signInAsync({ nonce });
  if (!credential.identityToken)
    throw new Error("apple login returned no id token");
  return loginWithIdToken(provider, {
    idToken: credential.identityToken,
    nonce,
    authorizationCode: credential.authorizationCode ?? undefined,
  });
}

// 사용자가 로그인 창을 닫은 경우는 실패가 아니라 취소로 처리합니다.
export const isLoginCancel = (error: unknown) =>
  error instanceof Error && /cancel/i.test(error.message);
