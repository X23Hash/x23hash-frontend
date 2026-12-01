import { tokens as t } from "@/theme/tokens";
import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { holdOverlay } from "./overlay-state";

const native = Platform.OS !== "web";

// iOS 기본 시트처럼 바운스 없는 timing 슬라이드를 위해 RN 코어 Animated를 사용합니다.
// RN Modal 안에서는 reanimated 진입 애니메이션이 네이티브에서 동작하지 않아 화면 위 오버레이로 그립니다.
// ponytail: 하드웨어 뒤로 가기(onRequestClose) 처리는 생략. 필요해지면 BackHandler를 연결합니다.
export function BottomSheet({
  visible,
  onClose,
  style,
  children,
}: PropsWithChildren<{
  visible: boolean;
  onClose: () => void;
  // 기본 여백·간격 대신 자체 배치를 쓰는 시트(예: 전체보기)가 덮어씁니다.
  style?: StyleProp<ViewStyle>;
}>) {
  const insets = useSafeAreaInsets();
  const [backdrop] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(10000));
  const entered = useRef(false);
  useEffect(() => (visible ? holdOverlay() : undefined), [visible]);
  useEffect(() => {
    if (visible) {
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: native,
      }).start();
    } else {
      entered.current = false;
      backdrop.setValue(0);
      translateY.setValue(10000);
    }
  }, [visible, backdrop, translateY]);
  if (!visible) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { opacity: backdrop },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          // 시안의 아래 여백은 40(iOS 홈 인디케이터 34 + 6). Android 시스템 내비게이션 바(48dp)처럼 더 높으면 그만큼 늘립니다.
          { paddingBottom: Math.max(40, insets.bottom + 6) },
          style,
          { transform: [{ translateY }] },
        ]}
        onLayout={(event) => {
          if (entered.current) return;
          entered.current = true;
          translateY.setValue(event.nativeEvent.layout.height);
          Animated.timing(translateY, {
            toValue: 0,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: native,
          }).start();
        }}
      >
        {/* 기본 시트에는 시안의 손잡이를 둡니다. 자체 배치 시트는 직접 그립니다. */}
        {!style && <View style={styles.handle} />}
        {children}
      </Animated.View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  overlay: { justifyContent: "flex-end", alignItems: "center", zIndex: 10 },
  backdrop: { backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    width: "100%",
    maxWidth: t.maxWidth,
    padding: 24,
    paddingBottom: 40,
    gap: 18,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: t.surface,
  },
  // 시안: 시트 위에서 29pt, 제목까지 16pt(여백 24·간격 18에서 보정).
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginTop: 5,
    marginBottom: -2,
    backgroundColor: t.muted,
  },
});
