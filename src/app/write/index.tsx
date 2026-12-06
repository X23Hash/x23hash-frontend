import { StoryBackground } from "@/features/feed/components/story-background";
import { uploadBackgroundImage } from "@/features/posts/api";
import { EditorScreen } from "@/features/writing/EditorScreen";
import { pickBackgroundPhoto } from "@/features/writing/pick-photo";
import { useWritingSession } from "@/features/writing/writing-session";
import { router } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useState } from "react";

export default function EditorRoute() {
  const { draft } = useWritingSession();
  const [exit, setExit] = useState<"idle" | "confirm" | "approved">("idle");
  usePreventRemove(Boolean(draft.body) && exit !== "approved", () =>
    setExit("confirm"),
  );
  useEffect(() => {
    if (exit === "approved") router.dismissTo("/");
  }, [exit]);
  return (
    <EditorScreen
      onExit={() =>
        exit === "confirm" ? setExit("approved") : router.dismissTo("/")
      }
      exitRequested={exit === "confirm"}
      onKeepEditing={() => setExit("idle")}
      onSubmit={() => router.navigate("/write/confirm")}
      pickPhoto={async () => {
        const form = await pickBackgroundPhoto();
        return form ? (await uploadBackgroundImage(form)).imageUrl : null;
      }}
      // 02.04: 고른 사진을 피드와 같은 방식(흐림 + 어두운 덮개)으로 화면 뒤에 깝니다.
      backdrop={
        draft.background.type === "photo" && (
          <StoryBackground
            background={{ type: "photo", imageUrl: draft.background.imageUrl }}
          />
        )
      }
    />
  );
}
