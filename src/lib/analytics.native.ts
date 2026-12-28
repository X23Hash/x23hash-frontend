import {
  getAnalytics,
  logEvent,
  logScreenView,
  setAnalyticsCollectionEnabled,
} from "@react-native-firebase/analytics";

// 앱 방문·행동 측정(Firebase → GA4). 웹(analytics.ts)과 같은 속성에 같은 이벤트 이름으로 보냅니다.
// 글 본문·계정 ID·토큰은 보내지 않습니다.
const analytics = getAnalytics();
// 값이 기기에 남으므로 개발용이 아닐 때도 다시 켭니다.
void setAnalyticsCollectionEnabled(analytics, !__DEV__).catch(() => {});

type Params = Record<string, string | number | boolean | undefined>;

export function trackPage(pathname: string) {
  void logScreenView(analytics, {
    screen_name: pathname,
    screen_class: pathname,
  }).catch(() => {});
}

export function track(event: string, params: Params = {}) {
  // Firebase는 참·거짓 값을 받지 않아 웹과 같은 "true"·"false" 글자로 보냅니다.
  const sent = Object.fromEntries(
    Object.entries(params)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [
        key,
        typeof value === "boolean" ? String(value) : value,
      ]),
  );
  logEvent(analytics, event, sent);
}
