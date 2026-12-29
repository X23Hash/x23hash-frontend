import { AuthProvider } from "@/features/auth/auth-session";
import { BgmProvider } from "@/features/bgm/use-bgm";
import { mergeGuestHidden } from "@/features/posts/api";
import { WritingSessionProvider } from "@/features/writing/writing-session";
import "@/global.css";
import { trackPage } from "@/lib/analytics";
import { pageTitle } from "@/lib/page-title";
import "@/lib/register-device-store";
import { tokens } from "@/theme/tokens";
import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import Head from "expo-router/head";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, type PropsWithChildren } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

// 상태 표시가 화면 옆에 있어 위쪽 안전 영역이 0인 기기(iPhone Duo, 접은 화면·펼친 화면 모두)에서는
// 헤더가 화면 맨 위에 붙습니다. 앱에서는 위쪽 여백을 최소 24pt로 올려 모든 화면에 한 번에 적용합니다
// (헤더 가운데가 듀오의 카메라 높이와 맞는 값).
// 웹은 브라우저가 화면 위를 차지하므로 그대로 둡니다.
const minTop = 24;
function TopInsetFloor({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  if (Platform.OS === "web" || insets.top >= minTop) return children;
  return (
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: minTop }}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
}

void SplashScreen.preventAutoHideAsync();
export default function RootLayout() {
  const [loaded, error] = useFonts({
    MaruBuri: require("@/assets/fonts/MaruBuri-Regular.ttf"),
    "MaruBuri-SemiBold": require("@/assets/fonts/MaruBuri-SemiBold.ttf"),
    Pretendard: require("@/assets/fonts/Pretendard-Regular.otf"),
    "Pretendard-Medium": require("@/assets/fonts/Pretendard-Medium.otf"),
    "Pretendard-SemiBold": require("@/assets/fonts/Pretendard-SemiBold.otf"),
  });
  useEffect(() => {
    if (!loaded && !error) return;
    void SplashScreen.hideAsync();
    // 앱이 화면을 그리기 시작하면 서버가 HTML에 넣어 둔 글(functions/_middleware.ts)을 지웁니다.
    if (Platform.OS === "web") document.getElementById("prerender")?.remove();
  }, [loaded, error]);
  const pathname = usePathname();
  useEffect(() => trackPage(pathname), [pathname]);
  if (!loaded && !error) return null;
  return (
    // 로그인·복원 완료 직후 게스트 숨김을 계정으로 병합합니다(서버 정책: 로그인 직후 1회).
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* 웹 탭 제목. 정적 렌더링이 비어 있는 <title>을 먼저 넣어서 +html이 아닌 여기서 정합니다.
          iOS에서는 Head가 Handoff로 동작해 origin 설정이 없다는 경고 창을 띄우므로 웹에서만 씁니다(2026-12-10). */}
      {Platform.OS === "web" && (
        <Head>
          <title>{pageTitle(pathname)}</title>
        </Head>
      )}
      <TopInsetFloor>
        <AuthProvider onAuthenticated={() => void mergeGuestHidden()}>
          <WritingSessionProvider>
            <BgmProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: "slide_from_right",
                  contentStyle: { backgroundColor: tokens.background },
                }}
              >
                {/* 로그인·약관 동의는 원래 화면 위에 시트로 뜹니다(07.02·07.03·07.06). */}
                {["login", "consent"].map((name) => (
                  <Stack.Screen
                    key={name}
                    name={name}
                    options={{
                      presentation: "transparentModal",
                      animation: "fade",
                      contentStyle: { backgroundColor: "transparent" },
                    }}
                  />
                ))}
              </Stack>
            </BgmProvider>
          </WritingSessionProvider>
        </AuthProvider>
      </TopInsetFloor>
    </GestureHandlerRootView>
  );
}
