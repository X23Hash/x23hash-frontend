import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

// 웹 정적 빌드의 공통 <head>입니다. Node에서만 실행돼 브라우저 API를 쓸 수 없습니다.
const title = "X23#";
const description =
  "그 사람에게 하지 못한 말, 익명으로 남기고 서로의 마음에 조용히 공감해요.";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <meta name="description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={title} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content="https://x23hash.blog/og.png" />
        <meta property="og:image:width" content="1024" />
        <meta property="og:image:height" content="500" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="apple-mobile-web-app-title" content={title} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* 애드센스 사이트 소유권 확인용 스크립트(요청 2026-12-10). ads.txt는 public/에 있습니다. */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7852686380701127"
          crossOrigin="anonymous"
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
