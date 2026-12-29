// 웹 로그인(인가 코드 방식). 세 공급자 모두 공급자 페이지로 갔다가 /login으로 돌아옵니다.
// 클라이언트 ID는 공급자 콘솔 등록값을 환경변수로 주입합니다. 비어 있으면 버튼이 잠깁니다.
import type { Provider } from "./api/auth-api";

const providers: Record<
  Provider,
  { clientId?: string; authorize: string; params: Record<string, string> }
> = {
  apple: {
    clientId: process.env.EXPO_PUBLIC_APPLE_CLIENT_ID,
    authorize: "https://appleid.apple.com/auth/authorize",
    // 이름·이메일(scope)을 요청하면 Apple이 주소가 아니라 POST로만 돌려줘 정적 웹에서 받을 수 없습니다.
    params: { response_mode: "query" },
  },
  google: {
    clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    params: { scope: "openid", prompt: "select_account" },
  },
  kakao: {
    clientId: process.env.EXPO_PUBLIC_KAKAO_CLIENT_ID,
    authorize: "https://kauth.kakao.com/oauth/authorize",
    params: { scope: "openid" },
  },
};

type WebGlobals = {
  location?: { origin: string; href: string };
  sessionStorage?: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
  };
};
const web = globalThis as WebGlobals;

export const redirectUri = () =>
  web.location ? `${web.location.origin}/login` : "";

// 웹 브라우저에서 인가 요청이 가능한 상태인지. 네이티브는 ID 토큰(SDK) 방식을 사용합니다.
export const webReady = (provider: Provider) =>
  Boolean(providers[provider].clientId && web.location && web.sessionStorage);

const stateKey = "x23hash.oauth.state";

// 인가 요청 URL을 만들고, 복귀 검증용 state(난수 + 공급자 + next 키)를 세션에 보관합니다.
export function buildAuthorizeUrl(provider: Provider, next?: string) {
  const { clientId, authorize, params } = providers[provider];
  const nonce = Math.random().toString(36).slice(2, 12);
  const state = `${nonce}.${provider}.${next ?? ""}`;
  web.sessionStorage?.setItem(stateKey, state);
  const query = new URLSearchParams({
    client_id: clientId ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    state,
    ...params,
  });
  return `${authorize}?${query.toString()}`;
}

// 콜백의 state를 보관값과 대조하고, 일치하면 공급자와 next 키를 돌려줍니다. 불일치는 위조로 보고 거부합니다.
export function consumeState(
  state: string | undefined,
): { provider: Provider; next?: string } | null {
  const saved = web.sessionStorage?.getItem(stateKey) ?? null;
  web.sessionStorage?.removeItem(stateKey);
  if (!state || !saved || state !== saved) return null;
  const [, provider, next] = state.split(".");
  return { provider: provider as Provider, next: next || undefined };
}
