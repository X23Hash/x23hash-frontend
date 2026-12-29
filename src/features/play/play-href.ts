// 토큰은 서버 기록과 Referer에 남지 않도록 쿼리가 아니라 # 뒤에 둡니다. 메타버스는 읽자마자 주소에서 지웁니다.
export function playHref(base: string, accessToken: string | null) {
  const url = new URL(base);
  url.searchParams.set("from", "app");
  if (accessToken) url.hash = `t=${accessToken}`;
  return url.toString();
}
