---
description: PrayMC 웹사이트 최적화·슬림화 (멀티 에이전트 + 적대적 검증)
disable-model-invocation: true
---

# 목표

PrayMC 웹사이트(Next.js 16 App Router + next-intl + Tailwind 4, OpenNext로 Cloudflare Workers 배포)를 동작과 디자인은 그대로 두고 다음 방향으로 정리해:

1. 사이트 퍼포먼스 최대화 (Cloudflare Workers 기준: TTFB, 워커 번들 크기, 클라이언트 JS, 캐시 적중)
2. 코드 줄 수와 파일 수 줄이기
3. 주석과 상수는 꼭 필요한 것만 남기기
4. 이름, 구조, 패턴의 일관성과 코드 품질 높이기

요구사항은 이 프롬프트로 확정이야. brainstorming은 건너뛰고 writing-plans부터 시작해.

# 성공 기준 (전부 숫자나 명령 출력으로 증명)

- 전부 통과: `pnpm format:check`, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, `pnpm build`, `pnpm exec opennextjs-cloudflare build`. 린트 경고도 0.
- before/after 표:
  - 줄 수와 파일 수: `src/**` + 루트 설정 파일 (`pnpm-lock.yaml`, `LICENSE.txt`, `public/` 제외)
  - 워커 번들 gzip 크기: `pnpm exec wrangler deploy --dry-run --outdir <scratchpad>` 출력의 gzip 값
  - 페이지별 클라이언트 JS gzip 합계 (`/ko`, `/ko/dealmeter`, 매치 상세 1개): HTML의 `<script src>`를 모아 파일별 gzip 크기 합산
  - TTFB 중앙값 10회: `pnpm exec opennextjs-cloudflare preview` + `curl -w '%{time_starttransfer}'`, 같은 페이지, cold/warm 구분
- 동작 동일: 3개 로케일 모든 라우트의 상태 코드, `<title>`/meta/hreflang/canonical, `sitemap.xml`, `robots.txt`, 보안 헤더와 CSP 헤더, 잘못된 매치 ID의 404. before/after HTML을 nonce와 빌드 해시 제거 후 diff해서 텍스트와 메타 차이 0.
- 화면 동일: before/after 스크린샷 비교 (1440px, 390px). `claude-in-chrome` 스킬을 쓸 수 있으면 사용. 클래스가 바뀐 곳은 스크린샷으로 동일함을 확인.

# 도구 (전부 사용)

- CodeGraph: 코드 이해와 영향 범위 파악은 `codegraph_explore` 먼저. 심볼을 고치기 전에 blast radius 확인.
- ponytail: 세션 내내 `full`. 시작할 때 `ponytail:ponytail-audit`, 변경 후 `ponytail:ponytail-review`.
- superpowers: `using-git-worktrees` → `writing-plans` → `dispatching-parallel-agents` → `requesting-code-review` / `receiving-code-review` → `verification-before-completion` → `finishing-a-development-branch`.
- Prettier: `pnpm format` (`.prettierrc.json`, printWidth 100). 포맷은 Prettier가 정한다. 손으로 맞추지 마.
- Lint: `pnpm lint` (eslint-config-next core-web-vitals + typescript)와 `pnpm exec tsc --noEmit`.
- 멀티 에이전트: Workflow 도구로 멀티 에이전트 오케스트레이션을 사용해 (명시적 허용). 워크플로 하나당 에이전트 20개 이내.

# 0단계: 안전장치

1. `git status`가 깨끗하지 않으면 멈추고, 미커밋 변경을 어떻게 할지 물어봐. 다른 작업과 섞지 마.
2. `superpowers:using-git-worktrees`로 새 브랜치 `refactor/slim-and-fast` 워크트리에서 작업.
3. 성공 기준의 before 수치, HTML, 스크린샷을 먼저 기록해 scratchpad에 저장.

# 1단계: 전문 읽기와 감사 (병렬)

- `src/` 전 파일과 루트 설정(`next.config.ts`, `open-next.config.ts`, `wrangler.toml`, `eslint.config.mjs`, `tsconfig.json`, `postcss.config.mjs`, `public/_headers`, `PRODUCT.md`)을 요약 말고 전문으로 읽어.
- `ponytail:ponytail-audit` 실행.
- 동시에 서브에이전트 4개가 각자 다른 관점으로 후보를 찾게 해. 후보마다 file:line, 근거, 예상 효과(숫자) 포함:
  - A. Cloudflare Workers / OpenNext 퍼포먼스
  - B. 줄 수와 파일 수 감소, 중복, 죽은 코드
  - C. 주석과 상수 정리 (아래 규칙 기준)
  - D. 일관성: 이름, export 방식, 파일 배치, Tailwind 클래스 패턴, 메시지 키 구조, params 처리, 타입 선언 위치

# 검증할 퍼포먼스 가설 (결론 아님: 측정으로 확인하거나 반박해)

1. `src/app/[locale]/layout.tsx`의 `force-dynamic`: CSP nonce(아직 Report-Only) 때문에 홈을 포함한 전 페이지가 요청마다 워커에서 SSR된다. 정적이나 ISR로 돌릴 수 있는 페이지와 CSP 대안(해시, nonce 적용 범위 축소)을 비교해. 보안 트레이드오프라 사용자 승인 필수.
2. `open-next.config.ts`가 기본값이라 OpenNext incremental cache가 없고 `revalidate`가 no-op이다. `src/lib/api.ts`는 Workers Cache API로 직접 캐시한다. 현 방식 유지 vs OpenNext 캐시(R2/KV, static assets cache) 비교. 새 Cloudflare 리소스가 필요하면 사용자 승인.
3. `NextIntlClientProvider`가 전체 메시지를 클라이언트로 보낸다. 클라이언트 컴포넌트는 `locale-switcher.tsx`, `timeline.tsx` 두 개뿐이다. 필요한 메시지만 넘기기.
4. API 호출이 공용 인터넷을 거친다 (WAF 때문에 `User-Agent` 지정). API 워커(`../DealMeter-Pray`)가 같은 Cloudflare 계정이면 Service Binding으로 홉을 없앨 수 있다. 다른 레포를 건드리므로 제안만 해.
5. `images.unoptimized`, `logo-lg.png`(61KB) vs `logo-lg.webp`(9KB): 실제 사용처와 LCP 영향.
6. 보안 헤더가 `next.config.ts`의 `headers()`와 `public/_headers`에 중복된다. 워커 응답과 정적 에셋 응답에 각각 필요한지 확인한 뒤에만 합치거나 지워.
7. `wrangler.toml`: `[limits] memory_mb` 유효성, Smart Placement, 정적 에셋 캐시 헤더.
8. `lucide-react` import 방식, 클라이언트 컴포넌트 크기, `loading.tsx` 3개의 스켈레톤 중복.

# 규칙

줄이기
- 삭제가 추가보다 낫다. 새 의존성 금지. 새 추상화는 기존 중복 2곳 이상을 지울 때만.
- Next.js 규약 파일(`page`, `layout`, `loading`, `not-found`, `sitemap`, `robots`)은 합치지 않는다. 한 곳에서만 쓰는 작은 컴포넌트는 사용처로 인라인.
- 코드 골프 금지. 한 번에 읽히지 않는 한 줄은 줄인 게 아니다.

주석
- 남김: 코드가 보여줄 수 없는 "왜"만 (외부 제약, 우회책, 보안 이유). 예: `middleware.ts`의 OpenNext/`proxy.ts` 이유, `api.ts`의 Cache API와 WAF `User-Agent` 이유.
- 삭제: 무엇/어떻게를 설명하는 주석, 타입을 반복하는 JSDoc, 주석 처리된 코드, 낡은 TODO.
- 남기는 주석은 한 줄.

상수
- 남김: 2곳 이상에서 사용, 신뢰 경계 검증값(`MATCH_ID_RE`, `MAX_PAGE`, `MAX_QUERY_LENGTH` 등), 이름 없이는 의미를 알 수 없는 값.
- 그 외는 사용처에 인라인.

절대 깨지 말 것
- 3개 로케일(ko 기본, en, ja)의 메시지 키 완전 동기화. 사용자에게 보이는 문구 변경 금지.
- `PRODUCT.md`에 적힌 푸터 문구 그대로.
- `middleware.ts` 유지. `proxy.ts`로 바꾸지 마 (OpenNext가 번들하지 못함).
- `next.config.ts`의 `NEXT_PUBLIC_API_URL` 빌드 가드.
- `src/lib/api.ts`의 입력 검증, 응답 형태 검증, 에러 처리.
- URL 구조, 메타데이터, 접근성 속성, 시각 디자인. 디자인은 impeccable 작업 영역이니 건드리지 마.
- `.env` 커밋 금지. push, deploy, merge는 묻고 나서.

# 2단계: 적대적 반박 검증 (모든 후보에 적용)

- 후보를 감사 관점별로 묶고, 묶음마다 작성자가 아닌 별도 에이전트 하나가 그 안의 후보 전부를 반박한다. 반박 에이전트에는 작성자의 추론은 주지 말고 주장과 관련 코드만 줘.
- 반박 관점: 동작이 바뀌는가? 엣지 케이스(빈 검색, 잘못된 로케일, 404, API 실패, 캐시 미스)에서 깨지는가? 성능 이득이 실제로 측정되는가? 줄은 줄었는데 읽기 더 어려워지는가? 일관성이 오히려 깨지는가?
- 판정: CONFIRMED (증거: 명령 출력 또는 file:line) / REFUTED / UNCERTAIN. CONFIRMED만 계획에 들어간다. UNCERTAIN과 승인 필요 항목은 사용자에게 한 번에 모아서 질문.
- 성능 주장은 측정값 없이 통과 못 한다. "더 빠를 것"은 증거가 아니다.

# 3단계: 계획

`superpowers:writing-plans`로 계획 작성. 항목마다 파일, 예상 줄 변화, 성능 효과(측정값), 위험, 검증 명령을 적어. 서로 다른 파일을 건드리는 작업끼리 묶어 병렬로 돌릴 수 있게 해. 승인 필요 항목은 따로 모아 보여주고, 승인받은 것만 진행.

# 4단계: 구현

- 같은 파일을 두 에이전트가 동시에 고치지 않게 나눠 병렬로 진행해. `superpowers:subagent-driven-development`는 병렬 구현을 금지하니 쓰지 마.
- 작업마다: 수정 → `pnpm format` → `pnpm lint` → `pnpm exec tsc --noEmit` → `pnpm test`. 실패하면 다음 작업으로 넘어가지 마.
- 주제별로 작은 커밋 (perf / 정리 / 일관성 분리).

# 5단계: 적대적 리뷰

- 새 리뷰어 에이전트 2개에게 diff만 주고 `ponytail:ponytail-review`와 `superpowers:requesting-code-review`를 실행해. 한 명은 "동작이 바뀐 곳 찾기", 다른 한 명은 "더 줄일 수 있는 곳과 불필요한 변경 찾기" 담당.
- 피드백은 `superpowers:receiving-code-review`로 검증해. 맞으면 고치고, 틀리면 근거로 반박.
- 리뷰는 1회만 한다. 고친 부분은 6단계에서 검증한다.

# 6단계: 최종 검증

`superpowers:verification-before-completion`. 성공 기준을 전부 다시 실행하고 after 수치, HTML diff, 스크린샷을 비교.

# 최종 보고 (한국어, 짧게)

1. before/after 표 (줄 수, 파일 수, 워커 gzip, 페이지별 JS gzip, TTFB)
2. 적용한 변경 (주제별, 커밋 해시)
3. 반박돼서 버린 후보와 이유 (한 줄씩)
4. 사용자 결정이 필요한 항목

그 다음 `superpowers:finishing-a-development-branch`로 병합 방식을 물어봐.
