# 브랜치별 빌드와 배포

- 유형: 개발 환경·배포 흐름
- 명세 상태: 확정
- 구현 상태: 파일 구성 완료, 외부 연결 대기
- 검증 상태: 일부 확인
- 갱신일: 2026-11-18
- 확정 근거: 사용자가 브랜치별 웹 자동 배포와 스킬을 통한 앱 빌드·배포로 변경했습니다. 웹은 Cloudflare Pages(2026-11-18 [서비스 이름 변경](rebrand-x23hash.md)으로 EAS Hosting에서 변경), 앱 제출은 Google Play 내부 테스트와 TestFlight입니다.
- 관련 규칙: [브랜치 운영](../conventions/branch.md)
- 관련 서비스 정책: 없음

## 목적과 범위 — PRD

브랜치 반영 시 웹 검사·빌드·배포를 자동화합니다. 앱은 main에서 [테스트 배포 자동화](app-test-automation.md)로 변경을 판정합니다. 앱 프로덕션 릴리스는 사람이 [app-release 스킬](../skills/app-release/SKILL.md)로 요청합니다.

| 대상 | 웹 | Android | iOS |
| --- | --- | --- | --- |
| develop | 정적 빌드와 Cloudflare Pages 미리보기(`develop.x23hash.pages.dev`) 배포 | 자동 실행 없음 | 자동 실행 없음 |
| main | 정적 빌드와 Cloudflare Pages 프로덕션(`x23hash.blog`, 기본 주소 `x23hash.pages.dev`) 배포 | 변경 판정 후 테스트 OTA 또는 Play 내부 테스트 | 변경 판정 후 테스트 OTA 또는 TestFlight |
| 두 브랜치 대상 PR | 검사와 정적 빌드 결과 보관 | 실행 없음 | 실행 없음 |

앱 테스트 자동화의 설정·판정·수동 프로덕션 절차는 [별도 명세](app-test-automation.md)를 따릅니다. 자동 스토어 공개·심사 제출은 포함하지 않습니다. development 앱은 개발 서버에 연결하는 클라이언트입니다. 서버 없이 실행할 내부 테스트 앱은 기존 preview 프로필을 별도 사용합니다.

## 실행 흐름 — IA

`PR 또는 push → npm ci → lint → 타입 검사 → 웹 빌드 → push 대상 웹 배포`

`앱 릴리스 요청 → app-release → 대상 소스·문서·검사·자격증명 확인 → EAS 빌드 → 요청한 스토어 제출`

- push는 병합뿐 아니라 직접 푸시도 포함합니다. 검사가 실패하면 후속 작업을 실행하지 않습니다.
- 웹 빌드 결과 dist를 Actions artifact로 보관한 뒤 `wrangler pages deploy`로 develop은 미리보기 주소, main은 프로덕션 주소에 올립니다.
- 앱 테스트 배포는 main에서 enable 변수와 마지막 성공 기준에 따라 실행합니다. 수동 앱 릴리스도 가능하며, 기본 소스는 main입니다. 성공한 이번 빌드 ID만 제출하며 `--latest`는 사용하지 않습니다.
- 같은 브랜치의 실행은 직렬화합니다. 실행 중인 작업은 취소하지 않습니다. GitHub concurrency는 여러 대기 실행 중 이전 대기 실행을 대체할 수 있으므로 모든 중간 커밋의 빌드를 보장하는 큐가 아닙니다.
- 수동 실행은 develop·main에서 가능합니다. 다른 브랜치에서는 검사와 웹 빌드만 수행합니다.

## 구현 설계 — Tech Spec

- 원본: `.github/workflows/build-deploy.yml`, `eas.json`, `package.json`, `eslint.config.js`
- GitHub Actions Linux runner·Node.js 24에서 npm 잠금 파일로 설치하고 Expo 기본 ESLint 설정과 타입 검사를 수행합니다. 네이티브 컴파일·서명은 EAS Build에서 수행합니다.
- EAS는 `npx --yes eas-cli@latest`로 실행합니다. 네이티브 프로필의 EAS 환경은 development·production으로 명시했습니다.
- 웹 export는 Actions 환경에서 수행합니다. 웹 전용 값은 `EXPO_PUBLIC_KAKAO_CLIENT_ID`와 `EXPO_PUBLIC_GA_ID`입니다. `EXPO_PUBLIC_GOOGLE_CLIENT_ID`·`EXPO_PUBLIC_APPLE_CLIENT_ID`는 웹과 앱이 함께 쓰며 아직 비어 있습니다([계정 스펙](account-access.md)의 2026-12-28 기록). 추가 시 웹과 네이티브의 `EXPO_PUBLIC_*` 값이 같은 환경을 가리키도록 별도 설정합니다.
- 웹 Actions 타임아웃은 20분입니다. 앱 스킬은 원격 Build·Submit 완료를 기다리며, 터미널 종료가 원격 작업도 취소한다고 가정하지 않습니다.
- 기존 production의 원격 버전 autoIncrement를 유지합니다. iOS 앱 ID는 앱 등록 후 eas.json의 submit.production.ios.ascAppId에 확인된 값을 기록합니다.
- iOS 스토어 빌드(production, 이를 잇는 testing)는 EAS 이미지 `macos-tahoe-26.6-xcode-27.2`(Xcode 27.2, iOS 27 SDK)를 씁니다(2026-12-09, App Store Connect의 iOS 27 SDK 경고에 따른 사용자 요청). 기본값 `auto`는 SDK 57에서 Xcode 26.6 이미지를 고릅니다. Xcode 27 이미지는 scene 생명주기가 필요하며 `app.json`의 `expo-build-properties`에서 `ios.enableSceneSupport`를 켜 두었습니다. `eas.json`은 fingerprint에 포함되므로 이 변경이 main에 들어가면 두 플랫폼 모두 새 빌드·제출이 됩니다. 로컬 Xcode 27.2로 시뮬레이터 개발 빌드는 동작했고, EAS 릴리스 빌드는 아직 확인 전입니다.
- [문서 리뷰 스킬](../skills/documentation-review/SKILL.md)은 에이전트가 커밋·로컬 빌드 전에 수행합니다. CI에는 AI 문서 리뷰 실행 환경이 없으며 lint·타입 검사가 문서 의미까지 검증하지 않습니다.

## 활성화에 필요한 설정

### GitHub

Settings → Secrets and variables → Actions에서 설정합니다. 비밀값은 저장소나 대화에 기록하지 않습니다.

| 종류 | 이름 | 용도 |
| --- | --- | --- |
| Secret | EXPO_TOKEN | EAS 프로젝트(`@x23hash/to-my-x`)의 빌드·업데이트·제출 권한이 있는 Expo 토큰 |
| Secret | CLOUDFLARE_API_TOKEN | Cloudflare Pages 편집 권한만 가진 API 토큰(웹 배포) |
| Secret | CLOUDFLARE_ACCOUNT_ID | Pages 프로젝트가 있는 Cloudflare 계정 ID |

2026-10-14 EXPO_TOKEN secret 등록을 확인했고, 사용자가 웹 준비 완료를 확인했습니다. App Store Connect 앱은 사용자 확인상 등록 전입니다. 파일 구성이 완료돼도 실제 배포 활성화까지 완료됐다고 보고하지 않습니다.

### Cloudflare Pages

- Pages 프로젝트 `x23hash`는 Direct Upload 방식입니다. 빌드는 Actions가 하고 결과물 `dist`만 `npx wrangler@4 pages deploy dist --project-name x23hash --branch <브랜치>`로 올립니다. Direct Upload 프로젝트는 Git 연동으로 바꿀 수 없으므로 대시보드에서 저장소를 연결하지 않습니다.
- 웹 공통 머리말(2026-12-09, 사용자 요청): 탭 제목 `X23#`(`src/app/_layout.tsx`의 `Head`), 검색 설명·공유 미리보기 제목·설명·`lang="ko"`(`src/app/+html.tsx`), 아이폰 홈 화면 아이콘 `public/apple-touch-icon.png`(앱 아이콘 180px). 공유 미리보기 이미지는 `https://x23hash.blog/og.png`(`public/og.png`, 스토어 그래픽 1024×500)입니다. 정적 웹이라 글마다 다른 미리보기는 없습니다. 정적 렌더링이 빈 `<title>`을 먼저 넣기 때문에 제목은 `+html.tsx`가 아니라 `Head`로 정합니다. `Head`는 iOS에서 Handoff 경고를 띄워 웹에서만 그립니다(2026-12-10).
- 애드센스 사이트 소유권 확인(2026-12-10, 사용자 요청): `adsbygoogle.js?client=ca-pub-7852686380701127` 스크립트와 `https://x23hash.blog/ads.txt`(`public/ads.txt`, 한 줄). 2026-12-25부터 스크립트는 모든 페이지가 아니라 글이 실제로 들어간 피드·글 상세 HTML에만 들어갑니다(아래 서버에서 글 넣기). 온보딩·MY·로그인·약관 등에는 없습니다. 광고 단위는 아직 넣지 않았습니다.
- 프로덕션 도메인(2026-12-09): `x23hash.blog`(hosting.kr 구입)의 네임서버를 웹 담당 Cloudflare 계정으로 돌리고, Pages `x23hash` 프로젝트의 Custom domains에 `x23hash.blog`·`www.x23hash.blog`를 연결했습니다(두 이름 모두 `x23hash.pages.dev` CNAME, 프록시). 루트 도메인은 도메인과 Pages가 같은 Cloudflare 계정에 있어야 연결됩니다. 백엔드 API와 관리자 페이지는 백엔드 쪽 도메인을 그대로 씁니다. 기본 주소 `x23hash.pages.dev`도 계속 동작합니다.
- 배포 브랜치가 프로젝트의 프로덕션 브랜치와 같으면 `x23hash.pages.dev`, 다르면 `<브랜치>.x23hash.pages.dev` 미리보기로 올라갑니다. 프로덕션 브랜치는 `main`입니다(프로젝트를 `wrangler pages project create x23hash --production-branch main`으로 만든 사용자 터미널 기록, 2026-11-18).
- 서버에서 글 넣기(2026-12-25, 기획 요청: view-source에 글이 보일 것): 정적 HTML은 본문이 비어 있어, Cloudflare Pages Functions(`functions/_middleware.ts`)가 접속 시점에 API에서 글을 받아 HTML에 넣습니다. `/`는 최신 글과 상세 링크, `/stories/{id}`는 글 본문, `/legal/terms`·`/legal/privacy`는 관리자에 등록된 문서입니다.
  - 앱이 켜지면 `src/app/_layout.tsx`가 넣어 둔 내용(`#prerender`)을 지우고 기존 화면을 그립니다. 봇에게만 다른 내용을 보이는 것이 아니라 같은 API의 같은 글입니다.
  - Expo의 서버 렌더링은 SDK 58부터 정식이라(57은 실험 기능) 쓰지 않았습니다. `web.output`은 `static` 그대로입니다.
  - `functions/login/app.ts`는 Android 앱의 Apple 로그인 결과를 앱으로 넘기는 주소(`/login/app`)입니다([계정 스펙](account-access.md)의 "Apple·Google 로그인 준비").
  - 실행 주소는 `public/_routes.json`으로 한정합니다. 무료 요금제의 실행 한도를 이미지·스크립트 요청이 쓰지 않게 하기 위해서입니다.
  - API 성공 응답은 60초 재사용합니다. 삭제·중단된 글이 최대 그만큼 HTML에 더 보일 수 있습니다. 없는 글은 404, API 장애나 3초 초과는 원래 HTML을 그대로 보냅니다.
  - `wrangler pages deploy dist`가 저장소 루트의 `functions/`를 함께 올립니다. 개발 서버(`expo start`)에서는 실행되지 않으므로 `npm run build:web` 뒤 `npx wrangler@4 pages dev dist`로 확인합니다. 단위 테스트는 `scripts/prerender.test.mjs`(CI 포함)입니다.
- 약관 짧은 주소: `/terms`·`/privacy`는 `/legal/terms`·`/legal/privacy`로 301 이동합니다. 원래 주소는 유지합니다(사용자 결정 2026-12-25).
- 애드센스 재심사 보완(2026-12-29, 사용자 요청): 광고 스크립트는 피드, 본문이 100자 이상인 글 상세, 주제별 마음(글을 5개 이상 읽었을 때)에만 넣습니다. 한두 줄짜리 글 하나만 있는 화면이 "가치가 낮은 콘텐츠"로 보이지 않게 하려는 자체 기준이며 구글이 정한 글자 수가 아닙니다. 화면 이동(SPA) 중에는 먼저 넣은 스크립트가 메모리에 남으므로 자동 광고는 끈 상태를 전제로 합니다.
  - 읽을거리 페이지: `/about`(서비스 소개), `/topics`·`/topics/{slug}`(주제별 마음 5개)는 앱 화면이 아니라 `functions/_site.ts`가 만드는 HTML입니다. 소개 글과 고른 글 ID는 `functions/_topics.ts`에 있고, 본문은 접속 때 API에서 읽어 수정·삭제·공개 중단이 반영됩니다(최대 60초 지연). 운영팀이 올린 글에서만 골랐습니다.
  - 검색 정보: 피드·글 상세·약관에 화면별 제목과 `https://x23hash.blog` 기준 canonical을 넣습니다(`src/lib/page-title.ts`를 앱과 서버가 함께 사용). 제목은 GA로도 나가므로 글 본문을 넣지 않고 작성 시각을 씁니다. `public/robots.txt`가 `/sitemap.xml`을 알리고, 사이트맵에는 고정 페이지와 100자 이상인 글만 올립니다. 사이트맵은 API를 여러 번 부르므로 1시간 저장합니다.
- 웹 방문 측정(2026-12-27, 사용자 요청): Google Analytics 4를 `src/lib/analytics.ts`에서 gtag.js로 붙입니다. 측정 ID는 공개 식별자이며 GitHub Actions 변수 `EXPO_PUBLIC_GA_ID`로 넣고, main 빌드에만 전달합니다. 값이 없으면 아무것도 보내지 않습니다. 앱은 아래 "앱 방문 측정"을 따릅니다.
  - 이벤트 이름은 이벤트 정의 문서(텍소노미 v0.2)를 따르고, GA4가 점을 받지 않아 밑줄로 바꿉니다. 보내는 것: `page_view`, `feed_story_impression`(1초 이상, 접속 한 번에 글마다 1회), `feed_full_view_click`, `feed_reaction_click`, `reaction_complete`, `feed_share_click`, `share_link_copy`, `write_entry_click`, `post_create_complete`, `post_create_fail`, `login_provider_click`, `login_complete`, `login_fail`, `signup_complete`, `account_withdraw_complete`. 나머지 P1·P2 이벤트는 넣지 않았습니다.
  - 글 본문·계정 ID·토큰은 보내지 않습니다. 등록 이벤트에는 글 ID도 넣지 않습니다(익명 글과 작성자 브라우저가 이어지지 않게). 주소는 경로와 `utm_*`만 보내 카카오 로그인 콜백의 `code`·`state`가 나가지 않습니다.
  - 첫 `page_view`는 gtag의 `config`가, 화면 이동부터는 코드가 보냅니다. 새 GA 태그에는 구글이 태그 관리자 컨테이너와 자동 페이지뷰를 붙이므로, `send_page_view: false`로 끄고 직접 보내면 첫 화면이 두 번 집계됩니다.
  - GA 관리자 설정(2026-12-27 적용): 속성 `X23# (x23hash)`(571729879), 웹 스트림 `https://x23hash.blog`, 측정 ID `G-DX6DC7XMW6`, 태그 컨테이너 `GTM-PPL68CD4`. 화면 이동은 코드가 직접 보내므로 향상된 측정의 "브라우저 방문 기록 이벤트를 토대로 한 페이지 변경사항"을 껐습니다. 원치 않는 추천에 `kauth.kakao.com`·`accounts.kakao.com`을 넣고 게시했습니다. 화면에서 이메일·전화번호·이름·주소를 찾아내는 "사용자 제공 데이터 자동 감지"는 익명 서비스라 껐습니다(사용자 결정 2026-12-27). 태그 설정은 저장 후 "제출 → 게시"까지 해야 적용됩니다.
- 앱 방문 측정(2026-12-28, 사용자 요청): Firebase 프로젝트 `x23hash`(번호 806165224179)를 위 GA 속성에 연결하고 Android(`com.x23hash.android`)·iOS(`com.x23hash.ios`) 앱을 등록했습니다. 코드는 `src/lib/analytics.native.ts`(`@react-native-firebase/analytics`)이며 이벤트 이름과 보내지 않는 정보는 웹과 같습니다. 화면 조회만 앱에서는 `screen_view`로 기록됩니다.
  - 설정 파일 `google-services.json`·`GoogleService-Info.plist`는 저장소 루트에 둡니다. 안의 API 키는 앱에 그대로 담겨 배포되는 식별용 값입니다.
  - 광고에 쓰지 않으므로 `firebase.json`에서 광고 ID·Android ID(SSAID)·광고 네트워크 등록·광고 동의 기본값을 끄고, `app.json`의 `blockedPermissions`로 라이브러리가 넣는 광고 ID 권한을 지웁니다. iOS는 `withoutAdIdSupport`로 IDFA 없는 제품을 씁니다. Play Console의 광고 ID "아니요" 답변과 맞춰야 하므로 함께 바꿉니다.
  - 개발용 실행(`__DEV__`)에서는 수집을 끕니다. 테스트 배포 앱의 사용은 집계됩니다.
  - `@react-native-firebase` 27은 iOS에서 Swift Package Manager만 지원해 `expo-build-properties`의 `ios.useFrameworks`가 `dynamic`이어야 합니다. 카카오 등 나머지 라이브러리는 Expo가 기존 정적 연결로 되돌립니다.
  - 네이티브 구성이 바뀌므로 main에 반영하면 OTA가 아니라 두 플랫폼 새 빌드로 나갑니다.
  - 앱은 100번째 글부터 지나간 글을 목록에서 덜어 내므로, 그 뒤 `feed_story_impression`의 `position`은 실제보다 작습니다.
  - 로컬 Android 릴리스 빌드는 Gradle 기본 Metaspace 512MB로는 메모리 부족으로 실패합니다. `-Dorg.gradle.jvmargs="-Xmx2048m -XX:MaxMetaspaceSize=1024m"`을 붙입니다. EAS 빌드 서버는 기본값이 1GB입니다.
- 스토어 등록정보(2026-12-28): 문구와 이미지 원본은 피그마 `x23#` 파일의 Store 페이지입니다. App Store 설명은 이모지를 받지 않아 소제목 앞 이모지만 `■`로 바꿨습니다. 약관이 만 14세 이상 가입이라 App Store 연령 등급은 계산값 13+ 대신 16+(한국 15+)로 올렸습니다. 카테고리는 라이프스타일(보조 소셜 네트워킹), 저작권은 약관의 운영자 이름입니다.
  - App Store 개인정보 답변: 사용자 ID·사진·작성 글(앱 기능, 신원 연결), 제품 상호작용(분석·앱 기능, 신원 연결), 기기 ID·대략적인 위치(분석, 연결 안 함). 추적에는 쓰지 않습니다. 수집 항목이 바뀌면 함께 고칩니다.
- 동적 라우트는 `public/_redirects`의 재작성 규칙으로 정적 파일에 연결합니다(`/stories/:id` → `stories/[id].html`, `/legal/:kind` → `legal/[kind].html`). 동적 라우트를 추가하면 이 파일에도 한 줄을 추가합니다.
- `build:web`이 `+not-found.html`을 `404.html`로 복사합니다. 최상위 `404.html`이 없으면 Pages가 없는 주소에도 첫 화면을 200으로 내려줍니다.
- 카카오 Redirect URI와 서버 CORS에는 프로덕션·develop 미리보기 주소를 모두 등록해야 합니다. 값은 [계정 스펙](account-access.md)의 2026-11-18 기록을 따릅니다.

### 서명과 스토어 연결

1. Android keystore와 iOS 인증서·프로비저닝 프로필을 EAS에 준비합니다. 앱 스킬에서 사용할 플랫폼·프로필을 먼저 설정합니다.
2. development 프로필의 iOS 실기기 빌드는 Apple Developer 계정과 등록한 기기 UDID가 필요합니다. 새 기기를 추가하면 프로비저닝 프로필을 갱신합니다. development-simulator는 수동 테스트용으로 유지합니다.
3. Google Play에 `com.x23hash.android` 앱을 만들고 첫 바이너리 업로드를 수동으로 완료합니다. Google Play 서비스 계정과 제출 권한을 설정하고 EAS에 제출 자격증명으로 저장합니다.
4. App Store Connect에 `com.x23hash.ios` 앱을 만들고 숫자 앱 ID를 eas.json의 submit.production.ios.ascAppId에 기록합니다. API key는 EAS에 제출 자격증명으로 저장합니다.
5. `npx eas-cli@latest credentials --platform android`와 `npx eas-cli@latest credentials --platform ios`로 자격증명을 관리합니다. 비밀키를 코드에 넣지 않습니다.

Submit 성공은 공개 완료가 아닙니다. Google Play 초기 설정·검토, Apple의 처리 완료와 TestFlight 그룹 설정이 추가로 필요할 수 있습니다.

웹 테마 훅의 초기 hydration 상태 갱신은 정적 HTML과 첫 클라이언트 렌더를 맞추는 기존 동작입니다. 해당 줄에만 `react-hooks/set-state-in-effect` 예외와 근거를 기록했습니다.

## 정식 출시 전 계정·앱 식별자 점검

2026-10-20 확정: 현재 연결된 계정과 앱 식별자로 내부 테스트를 계속합니다. 서비스 이름과 최종 배포 계정은 아직 확정하지 않았습니다. 새로운 Apple 계정으로 즉시 전환하거나 기존 테스트 앱을 삭제하지 않습니다.

앱 이름만 바꾸는 경우에는 식별자를 바꿀 필요가 없습니다. 최종 결정에 따라 Android 패키지명과 iOS Bundle ID도 바꾼다면 양쪽 스토어에 별도 앱으로 등록하고 배포 연결을 다시 검증합니다. 기존 테스트 앱의 업데이트나 데이터·테스터 자동 이전을 전제로 하지 않습니다.

공개 출시용 빌드를 만들거나 심사·공개 배포를 진행하기 전에 다음을 반드시 확인하고, 결과를 이 문서와 인수인계에 기록합니다. 계정·식별자가 미확정이면 해당 공개 출시 작업은 진행하지 않고 미결정 항목을 확인합니다. 현재 계정의 내부 테스트는 계속할 수 있습니다.

- 최종 표시 이름과 각 스토어의 앱 소유 계정·Apple 개발자 팀이 확정됐는가?
- Android package와 iOS bundleIdentifier를 유지할지 변경할지 결정했는가? 양쪽 값이 같아야 할 기술적 요구는 없습니다.
- app.json의 표시 이름·식별자, 스토어 앱 정보와 eas.json의 ascAppId가 최종 대상과 일치하는가?
- EAS의 플랫폼별 서명·제출 인증이 최종 계정과 앱에 연결돼 있는가? Expo owner·projectId는 Apple 계정 변경만으로 바꾸지 않습니다.
- 식별자가 바뀌었다면 새 앱의 버전 관리와 필요한 초기 업로드를 확인하고, 새 바이너리 빌드·내부 테스트 제출·설치·실행을 다시 검증했는가?
- 자동화 성공 기준 태그 app-test-android·app-test-ios가 이전 앱의 기록을 재사용하지 않는가? 대상 변경 시 기존 상태를 보존·확인한 뒤 해당 플랫폼 기준을 재설정하거나 앱별로 분리하고, 새 앱 최초 실행이 OTA가 아닌 빌드·제출로 진행되도록 합니다. 태그는 지금 삭제하지 않습니다.
- production 환경·채널과 최종 앱의 runtime이 맞는가? 기존 테스트 앱의 OTA 성공을 새 앱 배포 검증으로 대신하지 않습니다.

2026-11-18 확정: 표시 이름 `*23#`(2026-12-09 `X23#`으로 변경), 식별자 `com.x23hash.android`·`com.x23hash.ios`, 새 개인 Apple 계정의 앱 ID `6836202739`로 전환합니다. 상세와 남은 외부 설정은 [서비스 이름 변경](rebrand-x23hash.md)을 따릅니다. 위 점검은 에이전트 릴리스 절차이며, CI가 이 결정을 자동으로 검증하는 기능은 아직 없습니다.

## 제품 공개 출시 준비

제품 기능을 공개할 때는 [출시 운영값과 인수 기준](../policy/launch-operations.md)의 실제 약관·공급자 연결·문의 주소·자산과 화면별 QA도 확인합니다. 전달 자료는 필수 운영값 누락 시 공개 배포 차단을 요구합니다. 현재 CI에는 이 제품 설정 검사가 없으며, 기존 웹 자동 배포·앱 내부 테스트 성공을 제품 출시 준비 완료로 보지 않습니다. 검사 구현과 배포 연결 방식은 제품 연동 단계에서 정하고 검증합니다.

## 완료 조건과 검증

| 조건 | 검증 방법 | 현재 결과 |
| --- | --- | --- |
| 브랜치별 빌드·배포 대상 일치 | YAML·프로필·분기 검사 | 통과 |
| PR 원격 배포·앱 작업 차단 | YAML job·step 확인 | 통과 |
| lint·타입 검사 성공 | npm run lint, npm run typecheck | 통과 |
| 웹 정적 빌드 성공 | npm run build:web | 통과 |
| develop 웹 배포 성공 | Actions 38521762369 | 통과 |
| main 웹 배포·앱 빌드·제출 | 각 대상의 실제 실행 | 미실행 |
| Cloudflare Pages 동적 주소·404 응답 | `wrangler pages dev dist` 로컬 에뮬레이터 | 통과(2026-11-18) |
| Cloudflare Pages develop 배포 | Actions 44252478283, `https://develop.x23hash.pages.dev` 응답 조회 | 통과(2026-11-18). `/`·`/stories/123`·`/legal/terms` 200, 없는 주소 404 |
| Cloudflare Pages main 배포 | main push의 Actions 실행 | 미실행. `x23hash.pages.dev`는 아직 배포가 없어 404 |

## 변경 기록

- 2026-10-14: 웹은 develop·main 자동 배포, 앱은 요청 시 app-release 스킬로 빌드·제출하도록 확정했습니다. 머지마다 앱 바이너리를 생성하는 미커밋 구성을 변경했습니다.
- 2026-11-18: 서비스 이름 변경에 맞춰 웹 호스팅을 EAS Hosting에서 Cloudflare Pages로 옮기고 식별자를 `com.x23hash.*`로 바꿨습니다. 도메인 하나 때문에 Expo 구독을 하지 않기 위함입니다. 아래 2026-10-14 기록의 `to-my-x--develop.expo.app`은 옛 주소입니다.

## CI 검증 기록 — 2026-10-14

- 최초 실행 38521616720: lint 통과, 타입 검사 실패. Git에서 제외한 expo-env.d.ts에 CSS 타입 참조가 의존해 깨끗한 runner에서 실패했습니다.
- src/types/expo.d.ts에 Expo 타입 참조를 추가해 생성 파일 없이도 검사하도록 수정했습니다. 재실행 38521762369에서 lint·타입 검사·웹 빌드·artifact 업로드·EAS Hosting 배포가 모두 통과했습니다. 테스트 주소: https://to-my-x--develop.expo.app
