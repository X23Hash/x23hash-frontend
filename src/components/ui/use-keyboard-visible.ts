import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

// 화면 키보드가 올라와 있는지. 화면이 줄어든 뒤(keyboardDidShow)에 바뀝니다. 웹은 이벤트가 없어 항상 false입니다.
export function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}
