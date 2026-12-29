import { BellButton } from "@/components/ui/bell-button";
import { Button } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icons";
import { fullBleed, useSideInsets } from "@/components/ui/side-insets";
import { track } from "@/lib/analytics";
import { tokens as t, type } from "@/theme/tokens";
import { Image as ExpoImage } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullStorySheet } from "./components/full-story-sheet";
import { snapStart, StoryCard } from "./components/story-card";
import type { Feed } from "./hooks/use-feed";
import { headToDrop } from "./scroll-controls";
import type { Story } from "./types";

export function FeedScreen({
  feed,
  bellDot = false,
  onBell,
  onPlay,
  onReact,
  onShare,
  onMore,
}: {
  feed: Feed;
  bellDot?: boolean;
  onBell?: () => void;
  // 메타버스 입구. 없으면 버튼을 그리지 않습니다.
  onPlay?: () => void;
  onReact?: (story: Story) => void;
  onShare?: (story: Story) => void;
  onMore?: (story: Story) => void;
}) {
  const insets = useSafeAreaInsets();
  const side = useSideInsets(fullBleed);
  // 배경은 화면 끝까지 두고 글·버튼은 가운데 열 안에 둡니다.
  const inside = { paddingLeft: side.left, paddingRight: side.right };
  const [height, setHeight] = useState(812);
  // 03.02 전체보기 시트로 읽고 있는 글. 공감 상태가 바뀌어도 최신 값을 보이도록 ID만 보관합니다.
  const [readingId, setReadingId] = useState<string | null>(null);
  const reading = feed.items.find((item) => item.id === readingId) ?? null;
  const scrollY = useRef(0);
  // 보고 있는 글의 순서. 화면 크기가 바뀌면(접는 기기를 접거나 펼 때) 카드 높이가 달라지므로
  // 스크롤 위치가 아니라 이 순서로 같은 글에 다시 맞춥니다. 크기가 바뀌는 도중의 어긋난 위치는 무시합니다.
  const page = useRef(0);
  // 끌기 시작한 위치. 손을 뗄 때 민 방향과 거리를 재는 기준입니다.
  const dragStart = useRef(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      listRef.current?.scrollToOffset({
        offset: page.current * height,
        animated: false,
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [height]);
  const listRef = useRef<FlatList<Story>>(null);
  // 다음 글 5개의 사진 배경을 미리 받아 둡니다. 가까운 2개는 화면 밖에 미리 그려 두므로 그 너머까지 받는 셈입니다.
  // 이미 받은 사진은 캐시에서 바로 끝납니다.
  const prefetchAhead = (index: number) => {
    const urls = feed.items
      .slice(index + 1, index + 6)
      .flatMap((item) =>
        item.background.type === "photo" ? [item.background.imageUrl] : [],
      );
    if (urls.length > 0) void ExpoImage.prefetch(urls).catch(() => {});
  };
  // 새 글 묶음이 도착했을 때도 지금 위치 기준으로 미리 받습니다.
  const count = feed.items.length;
  useEffect(() => {
    prefetchAhead(page.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  const focused = useRef(true);
  // 한 글이 1초 이상 보이면 읽은 것으로 세고, 접속 한 번에 글마다 한 번만 보냅니다(이벤트 정의 문서 기준).
  const seen = useRef(new Set<string>());
  const reading1s = useRef<ReturnType<typeof setTimeout>>(undefined);
  const watch = (index: number) => {
    clearTimeout(reading1s.current);
    const story = feed.items[index];
    if (!story || seen.current.has(story.id)) return;
    reading1s.current = setTimeout(() => {
      if (!focused.current || AppState.currentState !== "active") return;
      seen.current.add(story.id);
      track("feed_story_impression", {
        post_id: story.id,
        position: index + 1,
        background_type: story.background.type,
      });
    }, 1000);
  };
  const firstId = feed.items[0]?.id;
  useEffect(() => {
    watch(page.current);
    return () => clearTimeout(reading1s.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstId]);
  // 웹은 탭이 숨겨질 때(display:none) 브라우저가 스크롤 위치를 버리므로, 복귀 시 추적해 둔 위치로 복원합니다.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      // 포커스 직후엔 화면이 아직 display:none이라 적용될 때까지 몇 프레임 재시도합니다.
      const y = scrollY.current;
      let frame = 0;
      let tries = 20;
      const restore = () => {
        scrollY.current = y;
        listRef.current?.scrollToOffset({ offset: y, animated: false });
        const node = listRef.current?.getScrollableNode() as
          { scrollTop?: number } | number | null | undefined;
        const applied =
          typeof node !== "object" ||
          node === null ||
          typeof node.scrollTop !== "number" ||
          Math.abs(node.scrollTop - y) <= 1;
        if (!applied && --tries > 0) frame = requestAnimationFrame(restore);
      };
      if (y > 0) frame = requestAnimationFrame(restore);
      return () => {
        cancelAnimationFrame(frame);
        focused.current = false;
      };
    }, []),
  );
  const toTop = (refreshAtTop: boolean) => {
    if (scrollY.current > 1)
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    else if (refreshAtTop) feed.refresh();
  };
  return (
    <View style={styles.outer}>
      <View
        style={[styles.screen, fullBleed && styles.bleed]}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      >
        {/* 웹은 휴대폰에서 빠르게 넘기면 다음 카드를 미처 그리지 못해 빈 검은 화면이 잠깐 보였습니다(2026-12-10 사용자 보고).
            카드는 불투명해서 덮이고, 빈자리에서만 이 표시가 보입니다. */}
        {Platform.OS === "web" && (
          <ActivityIndicator
            aria-hidden
            color={t.muted}
            style={StyleSheet.absoluteFill}
          />
        )}
        <FlatList
          ref={listRef}
          testID="feed-list"
          data={feed.items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <StoryCard
              story={item}
              height={height}
              onReact={onReact && (() => onReact(item))}
              onShare={onShare && (() => onShare(item))}
              onMore={onMore && (() => onMore(item))}
              onReadAll={() => {
                track("feed_full_view_click", { post_id: item.id });
                setReadingId(item.id);
              }}
            />
          )}
          style={styles.list}
          contentContainerStyle={
            feed.items.length === 0 ? { flexGrow: 1 } : undefined
          }
          // 넘기는 움직임은 기기의 페이지 넘김(pagingEnabled)에 맡깁니다. 부드러운 감속 곡선을 쓰기 때문입니다.
          // snapToInterval + 빠른 감속은 손을 떼는 순간 화면의 60%가 0.1초 만에 지나가 뚝 끊겨 보였습니다(측정 2026-12-06).
          // iOS에서 살짝만 민 경우는 기기가 제자리로 돌려보내므로 아래 onScrollEndDrag에서 다음 글로 보냅니다.
          pagingEnabled
          decelerationRate="fast"
          // 앞쪽 글을 덜어 낼 때 보고 있는 글이 제자리에 있게 합니다.
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          getItemLayout={(_, index) => ({
            length: height,
            offset: height * index,
            index,
          })}
          initialNumToRender={2}
          maxToRenderPerBatch={3}
          // 웹은 글을 덜어 내지 않는 대신 앞뒤로 더 많이 그려 둬 빠르게 넘겨도 빈 화면이 덜 보이게 합니다.
          windowSize={Platform.OS === "web" ? 9 : 5}
          showsVerticalScrollIndicator={false}
          // 맨 위에서 아래로 당기면 새로 고칩니다. (웹은 브라우저 동작을 따릅니다.)
          // iOS는 기본 표시가 화면 맨 위(카메라 영역 뒤)에 그려지고, 아래로 옮기면 훨씬 더 당겨야 해서
          // 기본 표시는 숨기고 헤더 아래에 직접 그립니다. Android는 기본 표시를 헤더 아래로 내립니다.
          refreshControl={
            <RefreshControl
              refreshing={feed.refreshing}
              onRefresh={feed.refresh}
              tintColor="transparent"
              colors={[t.background]}
              progressBackgroundColor={t.text}
              progressViewOffset={
                Platform.OS === "android" ? insets.top + 44 : undefined
              }
            />
          }
          // 끝에 닿기 전에 미리 받습니다: 남은 글이 3개쯤일 때 다음 쪽을 조회합니다.
          onEndReached={feed.loadMore}
          onEndReachedThreshold={3}
          scrollEventThrottle={16}
          onScrollBeginDrag={(event) => {
            dragStart.current = event.nativeEvent.contentOffset.y;
          }}
          onScrollEndDrag={(event) => {
            // Android는 기기가 가려는 위치를 알려 주지 않아 매번 아래 고정 속도 이동으로 덮어써서,
            // 손가락 속도와 상관없이 일정하게 넘어갔습니다(2026-12-10 사용자 보고). 기본 넘김에 맡깁니다.
            if (Platform.OS !== "ios") return;
            // 살짝만 밀어도(8pt 이상) 민 방향으로 한 칸 넘깁니다. 넘기는 도중에 다시 밀면 가고 있던 글의 다음 글로 갑니다.
            const { contentOffset, contentSize, targetContentOffset } =
              event.nativeEvent;
            const moved = contentOffset.y - dragStart.current;
            if (Math.abs(moved) < 8) return;
            const last = Math.max(0, Math.round(contentSize.height / height) - 1);
            const to = Math.min(
              last,
              Math.max(
                0,
                Math.round(dragStart.current / height) + Math.sign(moved),
              ),
            );
            // iOS는 기기가 가려는 위치를 알려 줍니다. 이미 같은 글로 가는 중이면 그대로 둡니다.
            if (
              targetContentOffset &&
              Math.round(targetContentOffset.y / height) === to
            )
              return;
            listRef.current?.scrollToOffset({
              offset: to * height,
              animated: true,
            });
          }}
          onScroll={(event) => {
            // 탭이 숨겨지는 순간 브라우저가 쏘는 0 스크롤 이벤트로 추적 위치가 깨지지 않게 합니다.
            if (!focused.current) return;
            const y = event.nativeEvent.contentOffset.y;
            const nearest = Math.round(y / height);
            if (Math.abs(y - nearest * height) < 1 && nearest !== page.current) {
              page.current = nearest;
              prefetchAhead(nearest);
              watch(nearest);
              // 한참 지나간 글은 목록에서 덜어 냅니다. 덜어 낸 만큼 위치 기록도 함께 당기고,
              // 화면 위치는 maintainVisibleContentPosition(앱)과 아래 보정(웹)이 유지합니다.
              // 웹은 덜어 내지 않습니다. 덜어 낸 뒤 위치를 맞춰도 브라우저의 스냅이 엉뚱한 카드로 다시 맞춰
              // 앞쪽 글로 튀고 잠깐 빈 화면이 보였습니다(2026-12-09 재현). 웹은 화면에 몇 장만 그려서 덜어 낼 이득도 작습니다.
              const drop = Platform.OS === "web" ? 0 : headToDrop(nearest);
              if (drop > 0) {
                const shift = drop * height;
                page.current = nearest - drop;
                scrollY.current -= shift;
                feed.dropHead(drop);
                requestAnimationFrame(() =>
                  listRef.current?.scrollToOffset({
                    offset: page.current * height,
                    animated: false,
                  }),
                );
                return;
              }
            }
            scrollY.current = Math.max(0, event.nativeEvent.contentOffset.y);
          }}
          ListEmptyComponent={
            feed.loading ? (
              <View style={[styles.loading, inside, { minHeight: height }]}>
                <ActivityIndicator
                  accessibilityLabel="마음 불러오는 중"
                  color={t.muted}
                />
                <Text style={styles.description}>마음을 불러오고 있어요.</Text>
              </View>
            ) : (
              // 03.06 마음 없음 · 03.07 불러오기 실패
              <View style={inside}>
                <View style={[styles.status, { paddingTop: height * 0.337 }]}>
                  <View style={styles.statusIcon}>
                    <Icon name={feed.error ? "retry" : "bookmark"} size={26} />
                  </View>
                  <Text accessibilityRole="header" style={styles.statusTitle}>
                    {feed.error
                      ? "마음을\n불러오지 못했어요."
                      : "아직 남겨진\n마음이 없어요."}
                  </Text>
                  {feed.error && (
                    <>
                      <Text style={styles.description}>
                        연결을 확인하고 다시 시도해 주세요.
                      </Text>
                      <View style={styles.retry}>
                        <Button
                          small
                          variant="secondary"
                          label="다시 불러오기"
                          onPress={feed.retry}
                        />
                      </View>
                    </>
                  )}
                </View>
              </View>
            )
          }
          ListFooterComponent={
            feed.items.length > 0 && (feed.loading || feed.error) ? (
              <View style={[inside, snapStart, { height }]}>
                <View style={styles.pagination}>
                  {feed.loading ? (
                    <ActivityIndicator
                      accessibilityLabel="다음 마음 불러오는 중"
                      color={t.text}
                    />
                  ) : (
                    <>
                      <Text style={styles.description}>
                        다음 마음을 불러오지 못했어요.
                      </Text>
                      <Button
                        small
                        variant="secondary"
                        label="다음 마음 다시 불러오기"
                        onPress={feed.retry}
                      />
                    </>
                  )}
                </View>
              </View>
            ) : null
          }
        />
        {/* 화면 맨 위(상태 표시줄 자리)를 눌러도 맨 위 글로 올라갑니다. 시스템 동작에 기대지 않고 직접 받습니다. */}
        <Pressable
          accessible={false}
          onPress={() => toTop(false)}
          style={[styles.statusBar, { height: insets.top }]}
        />
        <View
          pointerEvents="box-none"
          style={[
            styles.header,
            { top: insets.top, left: side.left, right: side.right },
          ]}
        >
          {/* 인스타그램과 같은 동작: 로고를 누르면 맨 위 글로 올라가고, 이미 맨 위면 새로 고칩니다. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="맨 위로"
            hitSlop={8}
            onPress={() => toTop(true)}
          >
            <Logo />
          </Pressable>
          {onPlay && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="스물세 시로 가기"
              onPress={onPlay}
              style={({ pressed }) => [
                styles.play,
                { left: side.safeLeft - side.left },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={styles.playLabel}>스물세 시</Text>
            </Pressable>
          )}
          <View style={[styles.bell, { right: side.safeRight - side.right }]}>
            <BellButton dot={bellDot} onPress={onBell} />
          </View>
        </View>
        {Platform.OS === "ios" && feed.refreshing && (
          <ActivityIndicator
            accessibilityLabel="새로 고치는 중"
            color={t.text}
            style={[styles.refreshing, { top: insets.top + 52 }]}
          />
        )}
        <FullStorySheet
          story={reading}
          onClose={() => setReadingId(null)}
          onReact={onReact && reading ? () => onReact(reading) : undefined}
          onShare={onShare && reading ? () => onShare(reading) : undefined}
          onMore={onMore && reading ? () => onMore(reading) : undefined}
        />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: "#0c0b09", alignItems: "center" },
  screen: {
    flex: 1,
    width: "100%",
    maxWidth: t.maxWidth,
    backgroundColor: t.background,
  },
  bleed: { maxWidth: "100%" },
  list: { flex: 1 },
  header: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  bell: { position: "absolute", right: 0 },
  play: {
    position: "absolute",
    height: 44,
    paddingHorizontal: t.gutter,
    justifyContent: "center",
  },
  playLabel: { ...type.guide, color: t.text },
  refreshing: { position: "absolute", alignSelf: "center" },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0 },
  loading: { alignItems: "center", justifyContent: "center", gap: 16 },
  status: { paddingHorizontal: t.gutter },
  statusIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: t.raised,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  statusTitle: { ...type.heading, color: t.text },
  description: { ...type.guide, color: t.muted, marginTop: 12 },
  retry: { marginTop: 20 },
  pagination: {
    flex: 1,
    padding: 24,
    paddingBottom: 130,
    gap: 18,
    justifyContent: "center",
  },
});
