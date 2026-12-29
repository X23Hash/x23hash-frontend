import { GoogleSignin } from "@react-native-google-signin/google-signin";
import type { IdTokenLogin } from "./api/auth-api";

// Android용 Google 로그인(SDK). iOS는 google-login.ios.ts가 대신 쓰입니다.
export async function googleLogin(): Promise<IdTokenLogin> {
  GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
  });
  await GoogleSignin.hasPlayServices();
  // 이전 계정이 남아 있으면 계정 선택 없이 로그인되므로 먼저 지웁니다.
  await GoogleSignin.signOut();
  const response = await GoogleSignin.signIn();
  if (response.type === "cancelled") throw new Error("google login canceled");
  if (!response.data.idToken)
    throw new Error("google login returned no id token");
  return { idToken: response.data.idToken };
}
