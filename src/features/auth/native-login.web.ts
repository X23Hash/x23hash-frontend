import type { LoginResult, Provider } from "./api/auth-api";

// 웹 번들용 스텁. 웹은 인가 코드 리다이렉트(web-oauth.ts)를 사용하므로 네이티브 SDK를 포함하지 않습니다.
export const nativeReady = (_provider: Provider) => false;

export async function nativeLogin(_provider: Provider): Promise<LoginResult> {
  throw new Error("native login is not available on web");
}

export const isLoginCancel = () => false;
