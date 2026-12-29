import { useSession } from "@/features/auth/auth-session";
import {
  loginWithCode,
  type Provider,
} from "@/features/auth/api/auth-api";
import { LoginScreen, type LoginPhase } from "@/features/auth/LoginScreen";
import {
  isLoginCancel,
  nativeLogin,
  nativeReady,
} from "@/features/auth/native-login";
import { resolveReturn } from "@/features/auth/return-target";
import {
  buildAuthorizeUrl,
  consumeState,
  redirectUri,
  webReady,
} from "@/features/auth/web-oauth";
import { track } from "@/lib/analytics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

// 웹 로그인의 인가 콜백(code·state)도 이 라우트로 돌아옵니다. state의 next 키로 원래 화면에 복귀합니다.
export default function LoginRoute() {
  const { status, login, mockLogin } = useSession();
  const { next, code, state, error } = useLocalSearchParams<{
    next?: string;
    code?: string;
    state?: string;
    error?: string;
  }>();
  const [phase, setPhase] = useState<LoginPhase>(
    code ? "busy" : error ? "failed" : "idle",
  );
  const [failDetail, setFailDetail] = useState<string>();
  const [returnKey, setReturnKey] = useState<string | undefined>(next);
  // 실패 화면의 "다시 시도하기"가 방금 고른 공급자로 다시 보내도록 기억합니다.
  const [provider, setProvider] = useState<Provider>("kakao");
  const exchanged = useRef(false);
  useEffect(() => {
    if ((!code && !error) || exchanged.current) return;
    exchanged.current = true;
    const check = consumeState(state);
    (async () => {
      if (check) setProvider(check.provider);
      if (check?.next) setReturnKey(check.next);
      if (!code) return;
      if (!check) throw new Error("state mismatch");
      await login(
        check.provider,
        loginWithCode(check.provider, { code, redirectUri: redirectUri() }),
      );
    })().catch((error) => {
      track("login_fail", { provider: check?.provider });
      setFailDetail(error instanceof Error ? error.message : String(error));
      setPhase("failed");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, error, state]);
  if (status === "ready") return <Redirect href={resolveReturn(returnKey)} />;
  if (status === "pending-consent")
    return (
      <Redirect
        href={{
          pathname: "/consent",
          params: returnKey ? { next: returnKey } : {},
        }}
      />
    );
  // 웹은 인가 코드 리다이렉트, 앱은 native-login.ts의 공급자별 방식으로 로그인합니다.
  const start = (provider: Provider) => {
    setProvider(provider);
    track("login_provider_click", {
      provider,
      entry_point: returnKey ?? "write",
    });
    if (Platform.OS === "web") {
      const web = globalThis as { location?: { href: string } };
      if (web.location) web.location.href = buildAuthorizeUrl(provider, returnKey);
      return;
    }
    setPhase("busy");
    login(provider, nativeLogin(provider)).catch((error) => {
        const canceled = isLoginCancel(error);
        if (!canceled) track("login_fail", { provider });
        // 개발 환경에서 실패 지점(SDK·토큰·서버 교환)을 구분하기 위한 로그입니다.
        if (__DEV__) console.warn(`[${provider} app login]`, error);
        setFailDetail(error instanceof Error ? error.message : String(error));
        setPhase(canceled ? "idle" : "failed");
      });
  };
  return (
    <LoginScreen
      // 글쓰기(기본 복귀 대상)와 피드의 공감·신고·차단은 시트, 알림·MY·설정에서의 진입은 전체 화면입니다.
      entry={
        !returnKey || returnKey === "write"
          ? "write"
          : returnKey === "feed"
            ? "react"
            : "page"
      }
      phase={phase}
      failDetail={failDetail}
      isReady={Platform.OS === "web" ? webReady : nativeReady}
      onLogin={start}
      onRetry={() => start(provider)}
      onCancel={() =>
        router.canGoBack() ? router.back() : router.replace("/")
      }
      onMockLogin={() => {
        mockLogin();
        router.replace({
          pathname: "/consent",
          params: returnKey ? { next: returnKey } : {},
        });
      }}
    />
  );
}
