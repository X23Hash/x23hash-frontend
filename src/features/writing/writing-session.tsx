import type { PostBackground } from "@/features/posts/types";
import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from "react";

type Draft = {
  body: string;
  selection: { start: number; end: number };
  scrollY: number;
  // 새 초안을 만들 때 프리셋 6종 중 하나를 무작위로 정해 초안과 함께 둡니다(Dev v0.2 F).
  // 내 사진을 고르면 사진으로 바뀌고, 사진을 빼면 프리셋을 다시 정합니다.
  background: PostBackground;
};
// 등록 시도. 결과를 확정할 때까지 보관하고, 같은 본문·배경의 재시도에는 같은 ID를 씁니다.
export type Submission = { id: string; body: string; background: PostBackground };
export const randomPreset = (): PostBackground => ({
  type: "preset",
  presetId: `0${1 + Math.floor(Math.random() * 6)}`,
});
const fresh = (): Draft => ({
  body: "",
  selection: { start: 0, end: 0 },
  scrollY: 0,
  background: randomPreset(),
});
const Context = createContext<{
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  clear: () => void;
  submission: Submission | null;
  setSubmission: (submission: Submission | null) => void;
} | null>(null);
// initialBody: 글 수정(05.06)은 새 글 초안과 섞이지 않도록 기존 본문으로 시작하는 별도 세션을 씁니다.
export function WritingSessionProvider({
  initialBody = "",
  children,
}: PropsWithChildren<{ initialBody?: string }>) {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...fresh(),
    body: initialBody,
    selection: { start: initialBody.length, end: initialBody.length },
  }));
  const [submission, setSubmission] = useState<Submission | null>(null);
  return (
    <Context.Provider
      value={{
        draft,
        update: (patch) => setDraft((previous) => ({ ...previous, ...patch })),
        clear: () => setDraft(fresh()),
        submission,
        setSubmission,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWritingSession() {
  const value = useContext(Context);
  if (!value) throw new Error("WritingSessionProvider is required");
  return value;
}
