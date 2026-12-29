// Android 앱의 Apple 로그인 복귀 주소(/login/app). Apple은 https 주소로만 돌려주므로
// 결과를 앱 주소(x23hash://)로 넘깁니다. 브라우저가 자동 이동을 막으면 버튼으로 돌아갑니다.
export function onRequestGet({ request }: { request: Request }) {
  const from = new URL(request.url).searchParams;
  const to = new URLSearchParams();
  for (const key of ["code", "state", "error"]) {
    const value = from.get(key);
    if (value) to.set(key, value);
  }
  // URLSearchParams가 따옴표와 꺾쇠를 모두 바꿔 주므로 HTML에 그대로 넣어도 안전합니다.
  const link = `x23hash://apple-login?${to}`.replaceAll("&", "&amp;");
  return new Response(
    `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>X23#</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#12110F;font:17px sans-serif"><a href="${link}" style="color:#12110F;background:#F5F0E6;padding:16px 32px;border-radius:32px;text-decoration:none">X23# 앱으로 돌아가기</a><script>location.replace(document.querySelector("a").href)</script></body></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    },
  );
}
