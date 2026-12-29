// Android Apple 로그인의 복귀 주소는 화면이 아니라 apple-web-login.ts가 받습니다.
// 앱이 꺼졌다 켜진 경우에는 진행 중이던 요청이 없으므로 로그인 화면을 다시 엽니다.
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  if (!path.startsWith("x23hash://apple-login")) return path;
  return initial ? "/login" : null;
}
