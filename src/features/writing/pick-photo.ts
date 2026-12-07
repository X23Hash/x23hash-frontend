// 02.03·02.04 배경 사진 고르기. 서버 규칙(JPG·PNG·WebP, 8MB 이하)에 맞는 사진만 업로드용 본문으로 만듭니다.
// 취소하면 null을 돌려주고, 던지는 오류의 문구는 모두 사용자에게 그대로 보일 수 있는 문장입니다.
const allowed = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 8 * 1024 * 1024;

export async function pickBackgroundPhoto(): Promise<FormData | null> {
  // 사진 선택 모듈이 없는 옛 빌드에서도 다른 화면이 깨지지 않게, 누를 때 불러옵니다.
  // 모듈이 없으면 불러오기가 실패하거나 빈 모듈이 오므로 둘 다 같은 안내로 바꿉니다.
  const picker = await import("expo-image-picker").catch(() => null);
  if (typeof picker?.launchImageLibraryAsync !== "function")
    throw new Error("이 버전에서는 사진을 고를 수 없어요. 앱을 업데이트해 주세요.");
  // iOS에서 직접 찍은 사진은 HEIC인데 quality만 낮춰서는 그대로 나옵니다(실기기 확인 2026-12-07).
  // Compatible로 받으면 시스템이 JPG로 바꿔 줍니다(PNG는 그대로).
  const result = await picker
    .launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      preferredAssetRepresentationMode:
        picker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    })
    .catch(() => {
      throw new Error("사진을 불러오지 못했어요. 다시 시도해 주세요.");
    });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? asset.file?.type ?? "";
  if (!allowed.includes(type))
    throw new Error("JPG·PNG·WebP 사진만 쓸 수 있어요.");
  if ((asset.fileSize ?? asset.file?.size ?? 0) > maxBytes)
    throw new Error("8MB 이하의 사진만 쓸 수 있어요.");
  const form = new FormData();
  // 웹은 고른 파일 그대로 넘깁니다. 앱은 Expo의 fetch가 React Native식 { uri } 첨부를 받지 않으므로
  // (Unsupported FormDataPart, 2026-12-06 확인) 파일 내용을 읽어 주는 객체(name·type·bytes)를 넘깁니다.
  if (asset.file) form.append("file", asset.file);
  else {
    const { File } = await import("expo-file-system");
    const file = new File(asset.uri);
    form.append("file", {
      name: asset.fileName ?? `background.${type.split("/")[1]}`,
      type,
      bytes: () => file.bytes(),
    } as unknown as Blob);
  }
  return form;
}
