import { Platform } from "react-native";

// 웹 방문·행동 측정(Google Analytics 4). 이벤트 이름은 이벤트 정의 문서(텍소노미 v0.2)를 따르되,
// GA4가 점을 받지 않아 밑줄로 바꿉니다(feed.share_click → feed_share_click).
// 측정 ID(EXPO_PUBLIC_GA_ID)가 없거나 앱이면 아무것도 보내지 않습니다.
// 글 본문·계정 ID·토큰은 보내지 않습니다. 남긴 글의 ID도 작성자와 이어지므로 등록 이벤트에 넣지 않습니다.
const id = process.env.EXPO_PUBLIC_GA_ID;
const enabled = Platform.OS === "web" && Boolean(id);

type Params = Record<string, string | number | boolean | undefined>;

// gtag.js는 배열이 아니라 arguments 객체만 명령으로 읽습니다.
function gtag(..._command: unknown[]) {
  const web = globalThis as { dataLayer?: unknown[] };
  (web.dataLayer ??= []).push(arguments);
}

// 주소에서 유입 출처(utm_*)만 남깁니다. 카카오 로그인 콜백의 code·state가 GA로 나가지 않게 합니다.
export function pageLocation(origin: string, pathname: string, search: string) {
  const kept = new URLSearchParams(
    [...new URLSearchParams(search)].filter(([key]) => key.startsWith("utm_")),
  ).toString();
  return `${origin}${pathname}${kept && `?${kept}`}`;
}

let started = false;
export function trackPage(pathname: string) {
  if (!enabled) return;
  // 이후의 모든 이벤트가 걸러 낸 주소를 쓰도록 설정보다 먼저 정합니다.
  gtag("set", {
    page_location: pageLocation(location.origin, pathname, location.search),
  });
  if (!started) {
    started = true;
    gtag("js", new Date());
    // 첫 페이지뷰는 config가 보냅니다. 직접 또 보내면 태그 컨테이너의 자동 페이지뷰와 겹쳐 두 번 집계됩니다.
    gtag("config", id);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.append(script);
    return;
  }
  gtag("event", "page_view");
}

export function track(event: string, params?: Params) {
  if (enabled) gtag("event", event, params);
}
