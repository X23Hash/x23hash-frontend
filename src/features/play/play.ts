import { openBrowserAsync } from "expo-web-browser";
import { Platform } from "react-native";
import { playHref } from "./play-href";

// 메타버스 "스물세 시" 주소. 비어 있으면 입구를 보이지 않습니다.
const playUrl = process.env.EXPO_PUBLIC_PLAY_URL;
export const playEnabled = Boolean(playUrl);

// 앱은 앱 안 브라우저로, 웹은 같은 탭에서 엽니다. 토큰이 없으면 둘러보기로 들어갑니다.
export async function openPlay(accessToken: string | null) {
  if (!playUrl) return;
  const href = playHref(playUrl, accessToken);
  if (Platform.OS === "web") window.location.assign(href);
  else await openBrowserAsync(href);
}
