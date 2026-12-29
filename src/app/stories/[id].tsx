import { backgroundFor } from "@/features/feed/api/feed-api";
import { StoryBackground } from "@/features/feed/components/story-background";
import { markBrowsed } from "@/features/onboarding/progress";
import { deletePost, getMyPost, getPost, updatePost } from "@/features/posts/api";
import { invalidateFeed } from "@/features/posts/feed-refresh";
import type { PostView } from "@/features/posts/types";
import { StoryDetailScreen } from "@/features/stories/StoryDetailScreen";
import { StorySheets, type SheetMode } from "@/features/stories/StorySheets";
import {
  DeleteConfirmPage,
  DeleteDonePage,
  EditDonePage,
} from "@/features/stories/StoryStatusPages";
import { EditScreen } from "@/features/writing/EditScreen";
import { ExitConfirm } from "@/features/writing/EditorScreen";
import {
  useWritingSession,
  WritingSessionProvider,
} from "@/features/writing/writing-session";
import { ApiError } from "@/lib/api";
import { formatStamp } from "@/lib/format";
import { randomId } from "@/lib/ids";
import { storyTitle } from "@/lib/page-title";
import { router, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import Head from "expo-router/head";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

// 05.03–05.07·05.11: 내 마음 상세와 수정·삭제 흐름. 한 라우트 안의 단계로 다룹니다.
type Phase = "view" | "edit" | "edited" | "confirmDelete" | "deleted";

// 05.06 수정 단계. 고친 내용이 있으면 닫을 때(화면의 뒤로·시스템 뒤로) 나가기 확인(02.11)을 거칩니다
// (이벤트 정의 문서 기준, 사용자 결정 2026-12-02). 고치던 내용은 상세를 보는 동안 남아 있습니다.
function EditPhase({
  original,
  save,
  onClose,
}: {
  original: string;
  save: (body: string) => Promise<void>;
  onClose: () => void;
}) {
  const { draft } = useWritingSession();
  const [asking, setAsking] = useState(false);
  const back = () => (draft.body !== original ? setAsking(true) : onClose());
  usePreventRemove(true, back);
  if (asking)
    return <ExitConfirm onKeep={() => setAsking(false)} onLeave={onClose} />;
  return <EditScreen original={original} save={save} onBack={back} />;
}

// 공유 링크 공개 상세와 내 마음 상세(mine=1)를 함께 처리합니다.
// 없거나 공개 중단·차단이면 서버가 404로 거부해 열람 불가를 표시합니다.
export default function StoryRoute() {
  const { id, mine } = useLocalSearchParams<{ id: string; mine?: string }>();
  const [sheet, setSheet] = useState<SheetMode | null>(null);
  const [post, setPost] = useState<PostView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [phase, setPhase] = useState<Phase>("view");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // 한 번의 수정·삭제 시도에 하나씩 만들고, 실패 후 재시도에도 같은 값을 씁니다.
  const operation = useRef<string | null>(null);
  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError(false);
    setUnavailable(false);
    (mine === "1" ? getMyPost(id) : getPost(id))
      .then(setPost)
      .catch((cause) => {
        if (cause instanceof ApiError && cause.status === 404)
          setUnavailable(true);
        else setError(true);
      })
      .finally(() => setLoading(false));
  }, [id, mine]);
  useEffect(() => {
    queueMicrotask(load);
  }, [load]);
  // 삭제 확인·수정 완료에서의 뒤로는 상세로 돌아갑니다(수정 중의 뒤로는 EditPhase가 처리). 삭제 완료의 뒤로는 그대로 나갑니다.
  usePreventRemove(
    phase === "edited" || phase === "confirmDelete",
    () => {
      if (!deleting) setPhase("view");
    },
  );
  // 공유 링크로 들어와 피드로 넘어가면 첫 방문 시뮬레이션을 띄우지 않습니다(사용자 결정 2026-12-02).
  const toFeed = () => {
    if (mine !== "1") markBrowsed();
    router.replace("/");
  };
  const leave = () => (router.canGoBack() ? router.back() : toFeed());
  const open = (next: Phase) => {
    operation.current = null;
    setDeleteError(null);
    setPhase(next);
  };
  if (phase === "deleted")
    return <DeleteDonePage onBackToMy={() => router.dismissTo("/my")} />;
  if (phase === "confirmDelete" && post)
    return (
      <DeleteConfirmPage
        busy={deleting}
        error={deleteError}
        onCancel={() => setPhase("view")}
        onDelete={() => {
          operation.current ??= randomId();
          setDeleting(true);
          setDeleteError(null);
          deletePost(post.id, operation.current)
            .then(() => {
              // 피드와 MY 목록에서 바로 빠지도록 다시 불러오게 합니다.
              invalidateFeed();
              setPhase("deleted");
            })
            .catch((cause) =>
              setDeleteError(
                cause instanceof ApiError && cause.code !== "NETWORK"
                  ? cause.message
                  : "삭제하지 못했어요.\n연결을 확인하고 다시 시도해 주세요.",
              ),
            )
            .finally(() => setDeleting(false));
        }}
      />
    );
  if (phase === "edited") return <EditDonePage onView={() => setPhase("view")} />;
  const owned = mine === "1" && post?.isMine === true;
  return (
    // 수정 중 상세로 돌아갔다 와도 쓰던 내용이 남도록 세션을 상세 화면 수명에 맞춥니다.
    // 저장에 성공해 본문이 바뀌면 새 본문으로 다시 시작합니다.
    <WritingSessionProvider
      key={post ? `${post.id}:${post.body}` : "empty"}
      initialBody={post?.body}
    >
      {phase === "edit" && post ? (
        <EditPhase
          original={post.body}
          onClose={() => setPhase("view")}
          save={async (body) => {
            operation.current ??= randomId();
            const updated = await updatePost(
              post.id,
              body,
              operation.current,
              post.background,
            );
            invalidateFeed();
            setPost(updated);
            setPhase("edited");
          }}
        />
      ) : (
        <>
          {Platform.OS === "web" && post && mine !== "1" && (
            <Head>
              <title>{storyTitle(formatStamp(post.publishedAt))}</title>
            </Head>
          )}
          <StoryDetailScreen
            story={
              post && !unavailable
                ? {
                    id: post.id,
                    body: post.body,
                    postedAt: post.updatedAt
                      ? `${formatStamp(post.publishedAt)} · 수정됨`
                      : formatStamp(post.publishedAt),
                    isMine: post.isMine,
                    suspended: post.visibility === "SUSPENDED",
                  }
                : null
            }
            backdrop={
              post && (
                <StoryBackground
                  background={backgroundFor(post.id, post.background)}
                />
              )
            }
            loading={loading}
            error={error}
            onRetry={load}
            onBack={leave}
            // 공개 중단된 글은 서버가 수정을 거부하므로(403 STORY4034) 수정 버튼을 보이지 않습니다.
            onEdit={
              owned && post?.visibility !== "SUSPENDED"
                ? () => open("edit")
                : undefined
            }
            onDelete={owned ? () => open("confirmDelete") : undefined}
            onShare={() => setSheet("share")}
            onExplore={() =>
              router.canGoBack() ? router.dismissTo("/") : toFeed()
            }
          />
          {sheet && (
            <StorySheets
              storyId={id ?? ""}
              shareUrl={post?.shareUrl}
              mode={sheet}
              onChange={setSheet}
              onClose={() => setSheet(null)}
            />
          )}
        </>
      )}
    </WritingSessionProvider>
  );
}
