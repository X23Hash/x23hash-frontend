import { Button } from "@/components/ui/button";
import { FlowPage } from "@/components/ui/flow-page";
import { Icon } from "@/components/ui/icons";
import { StatusPage } from "@/components/ui/status-page";
import { useKeyboardVisible } from "@/components/ui/use-keyboard-visible";
import { tokens as t, type } from "@/theme/tokens";
import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BodyInput } from "./BodyInput";
import { characters, validBody } from "./body-rules";
import { randomPreset, useWritingSession } from "./writing-session";

// 02.11 나가기 확인. 새 글 쓰기와 글 수정(05.06)이 함께 씁니다.
export function ExitConfirm({
  onKeep,
  onLeave,
}: {
  onKeep: () => void;
  onLeave: () => void;
}) {
  return (
    <StatusPage
      icon="pause"
      title="잠시 쉬어갈까요?"
      description={
        "쓰던 마음은 초안으로 남겨둘게요.\n돌아오면 이어서 쓸 수 있어요."
      }
    >
      <Button label="계속 쓰기" onPress={onKeep} />
      <Button variant="secondary" label="나중에 쓰기" onPress={onLeave} />
    </StatusPage>
  );
}

// 02.03 글쓰기 시작 · 02.04 내 사진 적용 · 02.05 빈 글 오류 · 02.06 긴 글 · 02.10 초안 이어쓰기 · 02.11 나가기 확인입니다.
export function EditorScreen({
  onExit,
  onSubmit,
  exitRequested,
  onKeepEditing,
  pickPhoto,
  backdrop,
}: {
  // 사진을 고르고 올린 뒤 서버가 준 주소를 돌려줍니다. 취소하면 null, 실패하면 사용자에게 보일 문구의 오류를 던집니다.
  pickPhoto: () => Promise<string | null>;
  // 내 사진을 고른 동안 화면 전체에 깔리는 배경(02.04)
  backdrop?: ReactNode;
  onExit: () => void;
  onSubmit: () => void;
  exitRequested: boolean;
  onKeepEditing: () => void;
}) {
  const { draft, clear, update } = useWritingSession();
  // 키보드가 올라오면 입력 칸을 화면 위로 올리고 하단 안내 문구를 숨겨, 낮은 화면(접는 기기의 바깥 화면 등)에서도
  // 쓰는 글이 하단 버튼에 가리지 않게 합니다. 24는 본문 여백, 12는 입력 칸 위에 남기는 틈입니다.
  const keyboard = useKeyboardVisible();
  const [inputY, setInputY] = useState(0);
  const photo =
    draft.background.type === "photo" ? draft.background.imageUrl : null;
  const [picking, setPicking] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // 사진이 없으면 고르고, 있으면 빼서 프리셋 배경으로 돌아갑니다.
  const onPhoto = () => {
    if (picking) return;
    setPhotoError(null);
    if (photo) return update({ background: randomPreset() });
    setPicking(true);
    pickPhoto()
      .then((imageUrl) => {
        if (imageUrl) update({ background: { type: "photo", imageUrl } });
      })
      .catch((cause) =>
        setPhotoError(
          cause instanceof Error ? cause.message : "사진을 올리지 못했어요.",
        ),
      )
      .finally(() => setPicking(false));
  };
  const [resuming, setResuming] = useState(Boolean(draft.body));
  // 빈 본문으로 남기기를 누른 뒤의 오류 표시. 입력하면 바로 사라집니다.
  const [emptyError, setEmptyError] = useState(false);
  const empty = draft.body.trim().length === 0;
  const error = emptyError && empty;
  if (exitRequested)
    return <ExitConfirm onKeep={onKeepEditing} onLeave={onExit} />;
  if (resuming)
    return (
      <StatusPage
        icon="pen"
        title={"쓰다 만\n마음이 있어요."}
        description={
          "쓰던 마음을 이어서 쓸까요?\n새로 시작하면 이전 초안은 사라져요."
        }
      >
        <Button label="이어서 쓰기" onPress={() => setResuming(false)} />
        <Button
          variant="secondary"
          label="새로 시작하기"
          onPress={() => {
            clear();
            setResuming(false);
          }}
        />
      </StatusPage>
    );
  return (
    <FlowPage
      onClose={onExit}
      backdrop={backdrop}
      keyboardScrollY={24 + inputY - 12}
      footer={
        <View style={styles.footer}>
          {!keyboard && (
            <Text style={styles.guide}>
              익명으로 공개돼요. 실명·연락처는 적지 말아주세요.
            </Text>
          )}
          <Button
            label="이대로 남기기"
            disabled={error}
            onPress={() => {
              if (validBody(draft.body)) onSubmit();
              else setEmptyError(true);
            }}
          />
        </View>
      }
    >
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          그 사람에게{"\n"}하지 못한 말이 있나요?
        </Text>
        <View onLayout={(event) => setInputY(event.nativeEvent.layout.y)}>
          <BodyInput error={error} />
        </View>
        <Text style={styles.count}>
          {characters(draft.body).length.toLocaleString()} / 1,000자
        </Text>
        <Text style={styles.label}>
          배경 <Text style={styles.optional}> (선택)</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? "배경 사진 빼기" : "배경 사진 추가"}
          accessibilityState={{ busy: picking }}
          hitSlop={8}
          onPress={onPhoto}
          style={[styles.photo, photo !== null && styles.photoSet]}
        >
          {picking ? (
            <ActivityIndicator
              accessibilityLabel="사진 올리는 중"
              color={t.muted}
            />
          ) : photo ? (
            <Image
              source={{ uri: photo }}
              contentFit="cover"
              accessible={false}
              style={styles.thumb}
            />
          ) : (
            <Icon name="image" size={20} />
          )}
        </Pressable>
        {photoError && (
          <Text accessibilityRole="alert" style={styles.photoError}>
            {photoError}
          </Text>
        )}
      </View>
    </FlowPage>
  );
}

const styles = StyleSheet.create({
  // 시안: 제목 위쪽이 헤더 아래 35pt(본문 여백 24 + 11), 입력창은 제목 아래 54pt.
  title: { ...type.heading, color: t.text, marginTop: 11, marginBottom: 54 },
  count: { ...type.caption, color: t.muted, marginTop: 11 },
  label: { ...type.guide, color: t.text, marginTop: 40 },
  optional: { color: t.muted },
  photo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginTop: 10,
    backgroundColor: t.surface,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  // 시안(02.04): 고른 사진을 밝은 테두리의 동그란 썸네일로 보입니다.
  photoSet: { borderWidth: 1.5, borderColor: t.text },
  thumb: { width: "100%", height: "100%" },
  photoError: { ...type.caption, color: t.danger, marginTop: 8 },
  footer: { paddingHorizontal: t.gutter, paddingBottom: t.gutter, gap: 16 },
  guide: { ...type.caption, color: t.muted, textAlign: "center" },
});
