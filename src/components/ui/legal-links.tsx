import { tokens as t, type } from "@/theme/tokens";
import { Link } from "expo-router";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

// 웹 화면 아래의 약관 링크입니다(기획 요청 2026-12-25). 앱은 설정에서 엽니다.
export function LegalLinks({ style }: { style?: StyleProp<ViewStyle> }) {
  if (Platform.OS !== "web") return null;
  return (
    <View style={[styles.row, style]}>
      <Link href="/legal/terms" style={styles.link}>
        이용약관
      </Link>
      <Text style={styles.link}>·</Text>
      <Link href="/legal/privacy" style={styles.link}>
        개인정보 처리방침
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 8 },
  link: { ...type.caption, color: t.muted },
});
