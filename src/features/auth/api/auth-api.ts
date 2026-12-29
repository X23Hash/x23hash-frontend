// X23# 인증 API 계약(/api/v1/auth). 공통 클라이언트가 ApiResponse 봉투를 해석합니다.
// node 테스트가 직접 로드하는 모듈이라 Metro 전용 @ 별칭 대신 상대 경로를 씁니다.
import { api } from "../../../lib/api.ts";

export { ApiError } from "../../../lib/api.ts";

export type LoginResult = {
  memberId: number;
  newMember: boolean;
  // true면 필수 약관 동의(08.06)가 필요합니다. 동의 전 토큰으로는 보호 기능을 쓸 수 없습니다.
  consentRequired: boolean;
  accessToken: string;
  refreshToken: string;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  // 재발급 응답에도 포함됩니다(약관 개정으로 다시 동의가 필요한 경우 포함).
  consentRequired?: boolean;
};

export type Provider = "apple" | "google" | "kakao";

export type IdTokenLogin = {
  idToken: string;
  nonce?: string;
  // Apple만 보냅니다. 탈퇴할 때 서버가 Apple 연결을 끊으려면 필요합니다.
  authorizationCode?: string;
};

// 로그인(웹): 인가 코드와 인가 요청에 쓴 redirect URI를 보냅니다.
// Apple·Google 주소는 카카오와 같은 모양으로 가정했습니다(서버 미구현, account-access.md 2026-12-28).
// nonce는 Android의 Apple 로그인만 보냅니다.
export const loginWithCode = (
  provider: Provider,
  login: { code: string; redirectUri: string; nonce?: string },
) =>
  api<LoginResult>(`/api/v1/auth/login/${provider}/code`, {
    method: "POST",
    body: login,
  });

// 로그인(앱): 공급자 네이티브 SDK로 받은 ID 토큰을 보냅니다.
export const loginWithIdToken = (provider: Provider, login: IdTokenLogin) =>
  api<LoginResult>(`/api/v1/auth/login/${provider}`, {
    method: "POST",
    body: login,
  });

// 리프레시 토큰을 회전해 새 토큰 쌍을 받습니다. 사용한 리프레시 토큰은 재사용할 수 없습니다.
export const refreshTokens = (refreshToken: string) =>
  api<TokenPair>("/api/v1/auth/token/refresh", {
    method: "POST",
    body: { refreshToken },
  });

// 리프레시 토큰 계열을 폐기합니다. 서버는 알 수 없는 토큰도 성공으로 응답합니다.
export const logoutServer = (refreshToken: string) =>
  api<void>("/api/v1/auth/logout", {
    method: "POST",
    body: { refreshToken },
  });
