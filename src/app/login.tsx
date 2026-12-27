import { useSession } from "@/features/auth/auth-session";
import {
  buildKakaoAuthorizeUrl,
  consumeKakaoState,
  kakaoRedirectUri,
  kakaoWebReady,
} from "@/features/auth/kakao";
import {
  isKakaoCancel,
  kakaoNativeLogin,
  kakaoNativeReady,
} from "@/features/auth/kakao-native";
import { LoginScreen, type LoginPhase } from "@/features/auth/LoginScreen";
import { resolveReturn } from "@/features/auth/return-target";
import { track } from "@/lib/analytics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

// 카카오 인가 콜백(code·state)도 이 라우트로 돌아옵니다. state의 next 키로 원래 화면에 복귀합니다.
export default function LoginRoute() {
  const { status, loginWithKakaoCode, loginWithKakaoIdToken, mockLogin } =
    useSession();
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
  const exchanged = useRef(false);
  useEffect(() => {
    if (!code || exchanged.current) return;
    exchanged.current = true;
    (async () => {
      const check = consumeKakaoState(state);
      if (check.next) setReturnKey(check.next);
      if (!check.valid) throw new Error("state mismatch");
      await loginWithKakaoCode(code, kakaoRedirectUri());
    })().catch((error) => {
      track("login_fail", { provider: "kakao" });
      setFailDetail(error instanceof Error ? error.message : String(error));
      setPhase("failed");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, state]);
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
  // 웹은 인가 코드 리다이렉트, 네이티브는 카카오 SDK의 ID 토큰으로 로그인합니다.
  const toKakao = () => {
    track("login_provider_click", {
      provider: "kakao",
      entry_point: returnKey ?? "write",
    });
    if (Platform.OS === "web") {
      const web = globalThis as { location?: { href: string } };
      if (web.location) web.location.href = buildKakaoAuthorizeUrl(returnKey);
      return;
    }
    setPhase("busy");
    kakaoNativeLogin()
      .then(({ idToken, nonce }) => loginWithKakaoIdToken(idToken, nonce))
      .catch((error) => {
        // 개발 환경에서 실패 지점(SDK·토큰·서버 교환)을 구분하기 위한 로그입니다.
        if (__DEV__) console.warn("[kakao app login]", error);
        setFailDetail(error instanceof Error ? error.message : String(error));
        setPhase(isKakaoCancel(error) ? "idle" : "failed");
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
      kakaoEnabled={Platform.OS === "web" ? kakaoWebReady() : kakaoNativeReady()}
      onKakao={toKakao}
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
