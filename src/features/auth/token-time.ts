// 액세스 토큰(JWT)의 남은 시간(ms). 읽을 수 없으면 0입니다.
export function tokenTimeLeft(token: string, now = Date.now()) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return exp ? Math.max(0, exp * 1000 - now) : 0;
  } catch {
    return 0;
  }
}
