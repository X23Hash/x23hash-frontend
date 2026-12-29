import { tokens as t, type } from "@/theme/tokens";
import { Link, type Href } from "expo-router";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

// 웹의 주요 화면(피드 더보기·글 상세·로그인·MY)에 두는 약관 링크입니다. 앱은 설정에서 엽니다.
export function LegalLinks({ style }: { style?: StyleProp<ViewStyle> }) {
  if (Platform.OS !== "web") return null;
  return (
    <View style={[styles.row, style]}>
      {/* 소개는 앱 화면이 아닌 서버 페이지(functions/_site.ts)라, 쓰던 화면을 두고 새 탭으로 엽니다. */}
      <Link href={"/about" as Href} target="_blank" style={styles.link}>
        서비스 소개
      </Link>
      <Text style={styles.link}>·</Text>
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
