import { tokens as t } from "@/theme/tokens";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PropsWithChildren,
  type Ref,
} from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { holdOverlay } from "./overlay-state";

const native = Platform.OS !== "web";

// iOS 기본 시트처럼 바운스 없는 timing 슬라이드를 위해 RN 코어 Animated를 사용합니다.
// RN Modal 안에서는 reanimated 진입 애니메이션이 네이티브에서 동작하지 않아 화면 위 오버레이로 그립니다.
// 닫기: 딤 탭 · 아래로 끌기(기본 시트) · Android 뒤로 가기. 모두 내려가는 애니메이션 뒤에 onClose를 부릅니다.
// visible이 false가 되면 같은 애니메이션으로 내려간 뒤 사라집니다(2026-12-10 사용자 요청: 자연스럽게).
// 시트 안 버튼으로 닫을 때도 내려가게 하려면 ref의 dismiss()를 부릅니다(onClose는 다 내려간 뒤 불림).
export type BottomSheetHandle = { dismiss: () => void };
export function BottomSheet({
  visible,
  onClose,
  style,
  ref,
  children,
}: PropsWithChildren<{
  visible: boolean;
  onClose: () => void;
  ref?: Ref<BottomSheetHandle>;
  // 기본 여백·간격 대신 자체 배치를 쓰는 시트(예: 전체보기)가 덮어씁니다. 끌어 닫기도 직접 처리합니다.
  style?: StyleProp<ViewStyle>;
}>) {
  const insets = useSafeAreaInsets();
  const [backdrop] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(10000));
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);
  const height = useRef(0);
  const entered = useRef(false);
  const leaving = useRef(false);
  // 내려가는 애니메이션. 빠르게 쳐 내린 경우 그 속도를 이어받아 더 짧게 내려갑니다.
  const leave = (done: () => void, velocity = 0) => {
    if (leaving.current) return;
    leaving.current = true;
    const duration = Math.min(
      220,
      Math.max(120, velocity > 0 ? (height.current / velocity) * 1000 : 220),
    );
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: height.current,
        duration,
        easing: Easing.in(Easing.quad),
        useNativeDriver: native,
      }),
      Animated.timing(backdrop, {
        toValue: 0,
        duration,
        useNativeDriver: native,
      }),
    ]).start(done);
  };
  const dismiss = (velocity?: number) => leave(onClose, velocity);
  const dismissRef = useRef(dismiss);
  useEffect(() => {
    dismissRef.current = dismiss;
  });
  useImperativeHandle(ref, () => ({ dismiss: () => dismissRef.current() }));
  useEffect(() => (shown ? holdOverlay() : undefined), [shown]);
  useEffect(() => {
    if (!shown) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        dismissRef.current();
        return true;
      },
    );
    return () => subscription.remove();
  }, [shown]);
  useEffect(() => {
    if (visible) {
      leaving.current = false;
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: native,
      }).start();
      return;
    }
    const reset = () => {
      entered.current = false;
      leaving.current = false;
      backdrop.setValue(0);
      translateY.setValue(10000);
      setShown(false);
    };
    // 이미 내려간 경우(딤 탭·끌기·뒤로 가기)는 바로 정리합니다.
    if (leaving.current) reset();
    else leave(reset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, backdrop, translateY]);
  // 아래로 끌면 시트가 손가락을 따라오고, 충분히 내리거나 빠르게 쳐 내리면 닫힙니다.
  const drag = Gesture.Pan()
    .runOnJS(true)
    .enabled(!style)
    .activeOffsetY(8)
    .failOffsetX([-16, 16])
    .onUpdate((event) => translateY.setValue(Math.max(0, event.translationY)))
    // 제스처 콜백은 렌더 중이 아니라 손을 뗄 때 실행됩니다.
    // eslint-disable-next-line react-hooks/refs
    .onEnd((event) => {
      const distance = Math.max(0, event.translationY);
      if (
        distance > height.current * 0.3 ||
        (distance > 24 && event.velocityY > 900)
      )
        return dismiss(event.velocityY);
      Animated.timing(translateY, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }).start();
    });
  if (!shown) return null;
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
          onPress={() => dismiss()}
        />
      </Animated.View>
      <GestureDetector gesture={drag}>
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
            height.current = event.nativeEvent.layout.height;
            if (entered.current) return;
            entered.current = true;
            translateY.setValue(height.current);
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
      </GestureDetector>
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
