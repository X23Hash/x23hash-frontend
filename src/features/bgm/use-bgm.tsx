import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { Platform } from "react-native";

// 앱이 떠 있는 동안 배경음악을 반복 재생합니다(사용자 요청 2026-12-10). 기본은 켜짐입니다.
// 앱: 무음 모드에서는 소리를 내지 않고, 백그라운드로 가면 expo-audio가 멈췄다가 돌아오면 이어 재생합니다.
// 웹: 브라우저가 사용자 동작 전 소리 재생을 막으므로 첫 클릭·터치·키 입력에서 시작하고, 탭이 숨겨지면 멈춥니다.
// 온보딩처럼 탭 밖 화면에서도 나오도록 루트 레이아웃에서 재생하고, 스피커 버튼은 useBgm으로 상태를 읽습니다.
export function BgmProvider({ children }: PropsWithChildren) {
  const player = useAudioPlayer(require("@/assets/audio/bgm.mp3"));
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    // expo-audio 플레이어는 속성 대입으로 설정하는 네이티브 객체입니다.
    // eslint-disable-next-line react-hooks/immutability
    player.loop = true;
    if (Platform.OS !== "web") {
      setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
      player.play();
      return;
    }
    const start = () => {
      player.play();
      for (const name of gestures)
        document.removeEventListener(name, start, true);
    };
    // 버튼(Pressable)이 클릭 전파를 막으므로 캡처 단계에서 받습니다.
    for (const name of gestures) document.addEventListener(name, start, true);
    const onVisibility = () => {
      if (document.hidden) player.pause();
      else if (player.currentTime > 0) player.play();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      for (const name of gestures)
        document.removeEventListener(name, start, true);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [player]);

  useEffect(() => {
    // expo-audio 플레이어는 속성 대입으로 설정하는 네이티브 객체입니다.
    // eslint-disable-next-line react-hooks/immutability
    player.muted = muted;
  }, [player, muted]);

  const toggle = () => setMuted((value) => !value);
  return <BgmContext value={{ muted, toggle }}>{children}</BgmContext>;
}

const BgmContext = createContext({ muted: false, toggle: () => {} });
export const useBgm = () => useContext(BgmContext);

// 브라우저가 소리 재생을 허락하는 사용자 동작입니다(스크롤은 해당하지 않음).
const gestures = ["click", "touchend", "keydown"] as const;
