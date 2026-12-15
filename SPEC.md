# Tiera — 서비스 기획서 (Spec v0.1)

> AI 모델의 로튼토마토. **벤치마크 점수(스펙)** 와 **커뮤니티 점수(체감)** 를 나란히 보여주고,
> 그 둘의 괴리를 재미 요소로 만드는 AI 모델 티어 사이트.

- 작성일: 2026-09-07
- 단계: **Spec** (다음 단계: Task → Impl → QA)
- 확정 스택: Next.js(App Router) + TypeScript + **Drizzle ORM** + PostgreSQL + Auth.js
- 데이터 전략: 수동 시딩 + 외부 소스 어댑터 훅 설계 (자동 수집은 후속)
- 수록 범위: **개발사 국적 기준 미국 · 중국 · 한국** 3개국 모델만

---

## 1. 컨셉과 핵심 가설

### 1.1 문제
AI 모델 성능 정보는 두 갈래로 갈라져 있고, 둘 다 일반 사용자에게 불친절하다.
- **벤치마크**: MMLU, SWE-bench, LMArena Elo… 숫자는 많은데 "그래서 나한테 좋은 모델이 뭔데?"에 답을 못 한다.
- **커뮤니티 여론**: 레딧·X·디스코드에 흩어져 있고 집계가 안 된다.

### 1.2 해법 (로튼토마토 구조)
| 로튼토마토 | Tiera |
|---|---|
| 평론가 점수 (Tomatometer) | **벤치마크 점수** — 공개 벤치마크 정규화 집계 |
| 관객 점수 (Audience Score) | **커뮤니티 점수** — 실사용자 항목별 평가 |
| 신선/썩음 아이콘 | **티어 배지** — Prism / Gold / Silver / Bronze |
| "평론가는 극찬, 관객은 혹평" | **괴리 배지** — 스펙 우위 / 체감 우위 |

### 1.3 핵심 가설
> 사용자는 "1위가 누구냐"보다 **"벤치마크는 높은데 실제로 써보면 별로인 모델이 뭐냐"** 를 더 궁금해한다.

이 괴리(gap)가 Tiera의 유일한 차별점이자 바이럴 포인트다. 랭킹 리스트만 있는 사이트는 이미 많다.

### 1.4 톤앤매너
- ~~재미로 보는 티어표. 카피에도 "재미로 보는" 뉘앙스를 남긴다.~~ → **23.11에서 바뀜.**
  일반인용 도구 모음이 되면서 "재미로"는 빠졌다. 권위 있는 척하지 않는다는 원칙은 그대로다.
- **화면 문구는 해요체.** 잘 모르는 사람에게 옆에서 알려주는 말투. 코드 주석은 평서체 유지.
- 다크 테마 고정. 브랜드 마크는 Figma 기준 4색 별(Prism 그라데이션 / Gold / Silver / Bronze).

---

## 2. 타깃 사용자

| 페르소나 | 상황 | 원하는 것 |
|---|---|---|
| **모델 고르는 개발자** | 사이드 프로젝트에 붙일 API 모델 선정 | 코딩 카테고리 랭킹 + 가격/컨텍스트 스펙 비교 |
| **구독 고민하는 일반 유저** | Claude vs GPT vs Gemini 중 뭘 결제할지 | 종합 티어와 한줄평, 카테고리별 강약점 |
| **AI 뉴스 소비자** | 신규 모델 출시 소식을 봄 | "이 모델 실제 평가 어떰?" 즉시 확인 |
| **평가 참여자** | 여러 모델을 실사용 중 | 내 평가를 남기고 순위에 반영되는 걸 봄 |

---

## 3. 정보 구조 (IA)

```
/                          랭킹 (홈)
  ├ 점수 타입 토글          커뮤니티 평가 | 벤치마크
  ├ 국가 필터              전체 | 미국 | 중국 | 한국
  ├ 카테고리 탭            종합 | 코딩 | 글쓰기 | 추론 | 멀티모달
  └ 검색                   모델명 / 개발사명

/models/[slug]             모델 상세
  ├ 듀얼 스코어 카드        커뮤니티 점수 · 벤치마크 점수 · 괴리 배지
  ├ 카테고리 레이더/바      4개 카테고리 점수
  ├ 스펙 표                컨텍스트, 가격, 모달리티, 출시일, 오픈웨이트 여부
  ├ 벤치마크 원본 표        벤치마크명 · 원점수 · 정규화 점수 · 출처 링크
  └ 리뷰 목록 + 작성 CTA

/compare?models=a,b,c      모델 비교 (최대 3개)
/about                     점수 산정 방식 (신뢰도 확보용 — 필수 페이지)
/me                        내가 쓴 리뷰 관리
/login                     OAuth 로그인
```

---

## 4. 티어 체계 — 브랜드 확정 (Figma 기준)

**소스 오브 트루스**: Figma `Tiera` 파일 — `Sources` 프레임
`https://www.figma.com/design/dLClHMt343tarQe1NuQUz3/Tiera?node-id=0-1`
구성: 티어별 별 카드 4장(PRISM / GOLD / SILVER / BRONZE) + 브랜드 보드 1장.

목업의 `S / A / B` 문자 배지는 **폐기 확정**. Figma의 4티어 별 마크로 통일한다.
(문자 티어는 브랜드 마크와 매칭되지 않아 아이덴티티가 두 갈래로 갈린다.)

| 티어 | 점수 구간 | 컬러 토큰 | Figma 표기 | 설명 |
|---|---|---|---|---|
| **PRISM** | 90 – 100 | `#7B68FF → #FFB868` (Gradient) | Gradient | 가장 뛰어난 성능의 **최상위 티어** |
| **GOLD** | 80 – 89.9 | `#FFD700` | (255, 215, 0) | 매우 우수한 성능의 **상위 티어** |
| **SILVER** | 65 – 79.9 | `#C0C6D4` | (192, 198, 212) | 안정적인 성능의 **중간 티어** |
| **BRONZE** | 0 – 64.9 | `#CD7F32` | (205, 127, 50) | 기본적인 성능의 **하위 티어** |

- 티어명·설명 문구는 Figma 브랜드 보드의 한국어 카피를 그대로 사용한다.
- 컷은 **절대 기준**(상대 백분위 아님). 모델 전반이 좋아지면 Prism이 늘어나는 게 자연스럽다.
- 티어 컷과 컬러 토큰은 `lib/tiers.ts` 한 곳에서만 관리하고, 어디서도 하드코딩하지 않는다.

### 4.1 별 마크 애셋 명세

Figma의 별은 **중심에서 뻗어 나온 10개의 삼각 패싯**으로 이루어진 3D 저폴리 별 +
뒤쪽 소프트 글로우(radial) 구조다. 4티어 모두 형태는 동일하고 **색만 다르다** —
단, PRISM만 패싯별로 색이 달라지는 멀티 휴(cyan → blue → violet → magenta → pink)다.

| 자산 | 파일명 | 용도 |
|---|---|---|
| Prism 별 | `tier-prism.svg` | 90점 이상 모델 배지 |
| Gold 별 | `tier-gold.svg` | 80~89점 |
| Silver 별 | `tier-silver.svg` | 65~79점 |
| Bronze 별 | `tier-bronze.svg` | 65점 미만 |

- 노출 사이즈: `sm 20px` (랭킹 행) / `md 40px` (모델 카드) / `lg 96px` (모델 상세 히어로)
- 글로우는 SVG에 굽지 말고 CSS(`filter: drop-shadow`)로 분리한다 — `sm`에서는 글로우 제거.
- **색만으로 티어를 구분하지 않는다**: 마크 옆에 항상 텍스트 라벨(PRISM/GOLD/…)을 동반한다.

**애셋 확보 방식: (B) SVG 컴포넌트 재구성 — 확정**

Figma 익스포트 대신 지오메트리를 코드로 재구성한다. 파일 4개 대신 1개, 크기 무손실,
티어 추가 시 색만 주입하면 되고, 서버 컴포넌트로 렌더되어 클라이언트 번들이 0이다.

```
components/tier/
  tierTokens.ts      지오메트리 + 티어별 컬러 토큰 + tierOf(score) + glowFilter()  ← 단일 소스
  TierStarDefs.tsx   그라데이션 <defs> 스프라이트. app/layout.tsx에 1회 마운트
  TierStar.tsx       별 본체. 훅 없음 = 서버 컴포넌트
```

설계 규칙:
- **그라데이션 정의는 문서당 1회**. 별마다 `<defs>`를 만들면 랭킹 20행에 `linearGradient` 200개가 쌓인다. 스프라이트로 빼면 DOM이 가벼워지고 `useId`가 필요 없어져 서버 컴포넌트로 남는다.
- **글로우는 CSS `drop-shadow`**. `radialGradient` + `circle`은 별 뒤에 동그란 판이 보인다 — Figma의 글로우는 별 실루엣을 따라 번지는 블룸이라 `drop-shadow`만이 그 모양을 낸다. 블러라서 비싸므로 히어로에서만 켠다.
- **`size < 28px`에서는 능선/중심점을 그리지 않는다.** 서브픽셀이라 어차피 안 보이는데 노드만 늘어난다.
- **기본은 `aria-hidden`**. 별 옆에 항상 텍스트 라벨을 두는 것이 규칙이므로, 리스트에서 `aria-label`을 켜면 "프리즘 티어 PRISM"으로 두 번 읽힌다. 라벨이 없는 자리에서만 `labelled` 프롭을 켠다.

> Figma와 픽셀 단위로 일치하지는 않는다. QA에서 Figma 스크린샷과 나란히 놓고 패싯 명암 대비만 맞춘다.

---

## 5. 점수 산정 로직 ★ 핵심

### 5.1 커뮤니티 점수

**평가 입력**: 카테고리별 5점 척도(정수 1~5). 안 써본 카테고리는 **"평가 안 함"** 선택 가능.

| 카테고리 | 종합 산출 가중치 |
|---|---|
| 코딩 (CODING) | 0.30 |
| 추론 (REASONING) | 0.30 |
| 글쓰기 (WRITING) | 0.20 |
| 멀티모달 (MULTIMODAL) | 0.20 |

**계산 단계**

```
1) 카테고리 단순 평균        R_c = mean(1..5 점수들)
2) 100점 환산               raw_c = R_c / 5 * 100        // 20 ~ 100
3) 베이지안 보정             S_c = (v_c * raw_c + m * C_c) / (v_c + m)
     v_c = 해당 카테고리 평가 수
     m   = 신뢰 임계 상수 (초기값 30, 상수로 관리)
     C_c = 전체 모델의 카테고리 c 평균 raw
4) 종합                     OVERALL = Σ(w_c * S_c) / Σ(w_c)
     단, v_c = 0 인 카테고리는 분모·분자에서 제외
5) 티어                     4절 컷 적용
```

> **왜 베이지안 보정인가**: 리뷰 3개짜리 신규 모델이 평균 5.0으로 1위를 먹는 사고를 막는다.
> 리뷰가 쌓일수록 전체 평균(C_c)의 영향이 사라지고 실제 평균에 수렴한다.

**신뢰 배지** (목업의 `공인` / `평가 중`)
- `CERTIFIED` (공인): 종합 평가 수 ≥ m
- `PROVISIONAL` (평가 중): 종합 평가 수 < m — 점수는 노출하되 회색 처리 + 툴팁

### 5.2 벤치마크 점수

```
1) 벤치마크별 min-max 정규화   N_b = 20 + ((value - min_b) / (max_b - min_b)) * 80
     - higherIsBetter = false 인 지표는 반전
     - 해당 벤치마크 결과가 3개 모델 미만이면 정규화 불가 → 제외
     - min/max는 "현재 DB에 등록된 전체 모델" 집합 기준 (재계산 시점: 시딩/갱신 후)
2) 카테고리 점수              BS_c = Σ(w_b * N_b) / Σ(w_b)     // 벤치마크별 가중치
3) 종합                       5.1과 동일한 카테고리 가중치 적용
4) 티어                       동일 컷
```

### 5.3 괴리 배지 (Tiera 시그니처) — **순위 차 기준으로 개정**

```
rankDiff = benchmarkRank - communityRank      // 순위는 1이 가장 높다

rankDiff ≥ +3  →  "체감 우위"   벤치마크 순위보다 커뮤니티 평가가 높은 모델
rankDiff ≤ -3  →  "스펙 우위"   벤치마크 순위는 높지만 체감 평가는 아쉬운 모델
그 외          →  "일치"
```

> **초안(점수 차 ±5)을 폐기한 이유.** 구현 후 실데이터로 돌려보니 판정이 무너졌다.
> 커뮤니티 점수는 5점 척도를 환산한 **절대 평점**이라 72~88에 몰리는데,
> 벤치마크 점수는 min-max 정규화 결과라 **상대 순위**에 가깝고 전 구간에 퍼진다.
> 두 점수를 그냥 빼면 "평가가 엇갈렸다"가 아니라 "두 척도의 분포가 다르다"를 재게 되어,
> 하위권 모델이 전부 괴리 +40~70으로 잡혔다 (HyperCLOVA X SEED가 +71.9로 최대 괴리).
> 순위 차는 척도에 무관하고, "벤치마크 6위인데 커뮤니티 12위"라고 그대로 보여줄 수 있다.
>
> 함께 적용한 보정: 벤치마크 정규화의 하한을 0이 아니라 **20**으로 두어
> 커뮤니티 점수와 같은 밴드에 올렸다 (`BENCH_FLOOR`). 두 점수를 나란히 그리는 화면이
> 여럿이라, 축의 바닥이 다르면 막대 비교 자체가 거짓말이 된다.
- 홈 랭킹 리스트 행과 모델 상세 상단에 노출.
- `/about`에 "가장 괴리가 큰 모델 TOP 5" 섹션을 두면 공유 유인이 된다. *(MVP 이후 검토)*

### 5.4 순위 변동 (▲2 / ▼1)

- `RankSnapshot` 테이블에 **매일 1회** (점수타입 × 카테고리 × 모델) 순위를 저장.
- 변동값 = `어제 rank - 오늘 rank`. 스냅샷이 없는 신규 모델은 `NEW` 배지.
- 갱신 주체: Vercel Cron → `/api/cron/snapshot` (`CRON_SECRET` 헤더 검증).

---

## 6. 데이터 모델 (Prisma 초안)

```prisma
enum Country      { US CN KR }   // 개발사 국적 기준. 미국·중국·한국만 등록한다.
enum Category     { CODING WRITING REASONING MULTIMODAL }
enum ScoreScope   { OVERALL CODING WRITING REASONING MULTIMODAL }
enum ScoreType    { COMMUNITY BENCHMARK }
enum Tier         { PRISM GOLD SILVER BRONZE }
enum ModelStatus  { CERTIFIED PROVISIONAL }
enum Modality     { TEXT IMAGE AUDIO VIDEO }
enum Role         { USER ADMIN }

model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String?
  image     String?
  role      Role     @default(USER)
  createdAt DateTime @default(now())
  reviews   Review[]
}

model Developer {
  id      String   @id @default(cuid())
  slug    String   @unique          // "anthropic"
  name    String                    // "Anthropic"
  country Country
  logoUrl String?
  models  Model[]
}

model Model {
  id             String    @id @default(cuid())
  slug           String    @unique   // "claude-sonnet-4-6"
  name           String              // "Claude Sonnet 4.6"
  developerId    String
  developer      Developer @relation(fields: [developerId], references: [id])
  description    String?
  releasedAt     DateTime?
  contextWindow  Int?                // 토큰
  inputPricePerM Decimal?  @db.Decimal(10, 4)
  outputPricePerM Decimal? @db.Decimal(10, 4)
  modalities     Modality[]
  isOpenWeight   Boolean   @default(false)
  status         ModelStatus @default(PROVISIONAL)
  isPublished    Boolean   @default(true)

  reviews          Review[]
  scores           ModelScore[]
  benchmarkResults BenchmarkResult[]
  snapshots        RankSnapshot[]

  @@index([developerId])
}

model Review {
  id        String   @id @default(cuid())
  userId    String
  modelId   String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  model     Model    @relation(fields: [modelId], references: [id], onDelete: Cascade)
  comment   String?  @db.Text        // 한줄평 (선택, 최대 500자)
  ratings   ReviewRating[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([userId, modelId])        // 1인 1모델 1리뷰
  @@index([modelId, createdAt])
}

model ReviewRating {
  id       String   @id @default(cuid())
  reviewId String
  review   Review   @relation(fields: [reviewId], references: [id], onDelete: Cascade)
  category Category
  score    Int                        // 1..5

  @@unique([reviewId, category])
}

// 집계 캐시 — 리뷰 변경 시 갱신. 랭킹 조회는 항상 이 테이블만 읽는다.
model ModelScore {
  modelId     String
  model       Model      @relation(fields: [modelId], references: [id], onDelete: Cascade)
  scoreType   ScoreType
  scope       ScoreScope
  raw         Float                   // 보정 전
  score       Float                   // 보정 후 (노출값)
  sampleCount Int                     // 평가 수 / 벤치마크 수
  tier        Tier
  updatedAt   DateTime   @updatedAt

  @@id([modelId, scoreType, scope])
  @@index([scoreType, scope, score])   // 랭킹 정렬용
}

model Benchmark {
  id             String    @id @default(cuid())
  slug           String    @unique     // "swe-bench-verified"
  name           String
  category       Category?             // null이면 종합에만 반영
  unit           String                // "%", "elo", "pass@1"
  higherIsBetter Boolean   @default(true)
  weight         Float     @default(1)
  sourceName     String
  sourceUrl      String
  results        BenchmarkResult[]
}

model BenchmarkResult {
  id          String    @id @default(cuid())
  modelId     String
  benchmarkId String
  model       Model     @relation(fields: [modelId], references: [id], onDelete: Cascade)
  benchmark   Benchmark @relation(fields: [benchmarkId], references: [id], onDelete: Cascade)
  value       Float
  measuredAt  DateTime
  sourceUrl   String?

  @@unique([modelId, benchmarkId])
}

model RankSnapshot {
  id        String    @id @default(cuid())
  modelId   String
  model     Model     @relation(fields: [modelId], references: [id], onDelete: Cascade)
  scoreType ScoreType
  scope     ScoreScope
  rank      Int
  score     Float
  date      DateTime  @db.Date

  @@unique([modelId, scoreType, scope, date])
  @@index([date, scoreType, scope])
}
```

> Auth.js 표준 테이블(`Account`, `Session`, `VerificationToken`)은 어댑터 스키마를 그대로 추가한다.

---

## 7. 화면 명세

### 7.1 홈 — 랭킹 (`/`)

**헤더**
- 좌: Tiera 로고(별 마크 + 워드마크) + 서브텍스트 `AI 모델 커뮤니티 평가`
- 중앙: 검색 입력 `모델 또는 개발사 검색` — 300ms 디바운스, 클라이언트 필터 + 서버 쿼리
- 우: 점수 타입 세그먼트 토글 `커뮤니티 평가` / `벤치마크`

**필터**
- 국가 칩: `전체` `미국` `중국` `한국` (4개 고정)
- 카테고리 탭: `종합` `코딩` `글쓰기` `추론` `멀티모달`
- 모든 필터 상태는 **URL 쿼리에 반영** (`?type=community&country=CN&scope=CODING`) — 공유 가능해야 한다.

**랭킹 행 (1행 구성)**
```
[순위]  [점수 원형]  [모델명]  [개발사 · 국가]        [비교 체크박스]  [티어 별 배지]
                    [공인/평가 중] [리뷰 N개] [▲2] [괴리 배지]
```
- 점수 원형: 티어 색 링 + 숫자. `PROVISIONAL`은 점선 링.
- 행 클릭 → 모델 상세. 체크박스는 이벤트 전파 차단.
- 비교 체크박스 2개 이상 선택 시 하단에 플로팅 바 `선택한 N개 비교하기` (최대 3개, 초과 시 토스트).
- 기본 20개 + 무한 스크롤 (cursor 기반).

**빈/에러 상태**
- 검색 결과 0건: "‘{검색어}’와 일치하는 모델이 없어요" + 필터 초기화 버튼
- 해당 카테고리 평가가 없는 모델은 리스트에서 제외 (`sampleCount = 0`)

### 7.2 모델 상세 (`/models/[slug]`)

1. **히어로**: 모델명, 개발사·국가, 출시일, 오픈웨이트 배지
2. **듀얼 스코어 카드** (좌우 2분할)
   - 커뮤니티 점수 (티어 별 마크 + 점수 + 리뷰 수 + 공인/평가 중)
   - 벤치마크 점수 (티어 별 마크 + 점수 + 반영 벤치마크 수)
   - 하단 중앙에 괴리 배지 + 한 줄 설명
3. **카테고리 breakdown**: 4개 카테고리 가로 바 차트. 커뮤니티/벤치마크 두 계열 오버레이.
4. **스펙 표**: 컨텍스트 윈도우, 입출력 가격($/1M), 모달리티, 오픈웨이트, 출시일
5. **벤치마크 원본 표**: 벤치마크명 · 원점수 · 정규화 점수 · 측정일 · 출처 링크(외부)
6. **리뷰 섹션**
   - 상단: `평가하기` 버튼 (비로그인 → 로그인 유도 / 이미 작성 → `내 평가 수정`)
   - 정렬: 최신순 / 평점 높은순 / 평점 낮은순
   - 리뷰 카드: 유저 아바타·닉네임, 카테고리별 점수 칩, 한줄평, 작성일, (본인 것이면 수정/삭제)

### 7.3 리뷰 작성 모달

- 4개 카테고리 각각 별 5개 + `평가 안 함` 토글
- 최소 1개 카테고리 필수
- 한줄평 선택, 0~500자 카운터
- 제출 → 낙관적 업데이트 + 점수 재계산 후 갱신된 점수 표시 ("내 평가가 반영됐어요, 종합 88.2 → 88.4")

### 7.4 비교 (`/compare?models=a,b,c`)

- 최대 3개. URL만으로 재현 가능.
- 상단 3열 카드: 각 모델의 듀얼 스코어 + 티어
- 카테고리 레이더 차트 1개에 3개 모델 오버레이
- 스펙 비교 표 — **행마다 최고값 하이라이트** (가격은 낮은 쪽이 우위)
- 공통 벤치마크만 추려서 바 차트 비교
- 모델 추가/교체 셀렉트

### 7.5 점수 산정 방식 (`/about`)

5절의 공식과 상수를 그대로 사람 말로 풀어 쓴 페이지. **MVP 필수** —
점수 근거를 공개하지 않으면 "이 사이트 점수 신뢰 못 함"이 첫 피드백으로 온다.

---

## 8. 주요 플로우

### 8.1 첫 방문 → 리뷰 작성
```
홈 랭킹 → 모델 카드 클릭 → 상세 → [평가하기]
  → 비로그인? → 로그인 모달(GitHub/Google) → OAuth → 원래 모델 상세로 복귀 (callbackUrl)
  → 평가 모달 → 카테고리 별점 + 한줄평 → 제출
  → POST /api/models/{slug}/reviews
  → 트랜잭션: Review + ReviewRating upsert → 해당 모델 ModelScore 재계산
  → 응답에 갱신 점수 포함 → UI 반영
```

### 8.2 점수 재계산 트리거
| 이벤트 | 재계산 범위 |
|---|---|
| 리뷰 생성/수정/삭제 | 해당 모델의 COMMUNITY 5개 scope |
| 전체 평균 `C_c` 갱신 | 일 1회 배치 (전 모델 재계산) |
| 벤치마크 시딩/갱신 | 전 모델 BENCHMARK 재계산 (min-max가 바뀌므로) |
| 일 1회 크론 | RankSnapshot 저장 |

### 8.3 모델 비교
```
홈에서 체크박스 2~3개 → 플로팅 바 → /compare?models=a,b
  또는 상세 페이지의 [비교에 추가] → 비교 트레이에 적재
```

---

## 9. API 명세

| Method | Path | 설명 | 인증 |
|---|---|---|---|
| GET | `/api/models` | 랭킹 목록. `?type=community\|benchmark&scope=OVERALL&country=&q=&cursor=&limit=20` | - |
| GET | `/api/models/[slug]` | 상세 (스코어·스펙·벤치마크 포함) | - |
| GET | `/api/models/[slug]/reviews` | 리뷰 목록. `?sort=recent\|high\|low&cursor=` | - |
| POST | `/api/models/[slug]/reviews` | 리뷰 생성 (upsert 아님, 중복 시 409) | 필요 |
| PATCH | `/api/reviews/[id]` | 본인 리뷰 수정 | 본인 |
| DELETE | `/api/reviews/[id]` | 본인 리뷰 삭제 | 본인 |
| GET | `/api/compare?models=a,b,c` | 비교 데이터 묶음 | - |
| GET | `/api/search?q=` | 모델·개발사 통합 검색 (자동완성) | - |
| POST | `/api/cron/snapshot` | 일일 랭킹 스냅샷 | `CRON_SECRET` |

- 응답 형식 통일: `{ data, meta?: { nextCursor, total } }` / 에러 `{ error: { code, message } }`
- 입력 검증은 **Zod 스키마 한 곳**에서 정의하고 클라이언트 폼과 서버가 공유한다.

---

## 10. 데이터 소스 어댑터 (자동화 훅)

지금은 시딩이지만, 나중에 외부 소스를 갈아끼울 수 있게 인터페이스만 먼저 판다.

```ts
// lib/data-sources/types.ts
export interface BenchmarkSource {
  readonly id: string;                       // "seed" | "lmarena" | ...
  fetchResults(): Promise<RawBenchmarkResult[]>;
}

export interface RawBenchmarkResult {
  modelSlug: string;
  benchmarkSlug: string;
  value: number;
  measuredAt: Date;
  sourceUrl?: string;
}
```
- MVP 구현체: `SeedBenchmarkSource` — `prisma/seed/benchmarks.json`을 읽는다.
- 후속: `LmArenaSource` 등. 수집기는 `RawBenchmarkResult[]`만 반환하고,
  정규화·집계는 공용 파이프라인(`lib/scoring/benchmark.ts`)이 담당한다.
- **원칙**: 수집(collect) / 정규화(normalize) / 집계(aggregate) / 표시(present) 4단계를 파일로 분리.

**시딩 초기 데이터 범위** (2026-09 기준, 각 개발사 공식 문서·공개 자료 확인)

| 국가 | 개발사 · 모델 |
|---|---|
| 미국 | Anthropic — Claude Fable 5.1 / Opus 5 / Sonnet 5 / Haiku 4.5<br>OpenAI — GPT-6 Astra / GPT-5.6 Sol · Terra · Luna<br>Google — Gemini 3.1 Pro / 3.8 Flash<br>SpaceXAI(구 xAI) — Grok 4.6 · Meta — Muse Spark 1.3 |
| 중국 | DeepSeek-V4-Pro · Kimi K3(Moonshot) · Qwen3.8-Max(Alibaba) · GLM-5.3(Z.ai) |
| 한국 | Solar Pro 4(Upstage) · K-EXAONE 2.0(LG AI Research) · HyperCLOVA X SEED Think(Naver Cloud) |

- 총 19개 모델 / 개발사 12곳 / 벤치마크 7종
- 출시일·컨텍스트·가격·모달리티·오픈웨이트는 확인한 값만 넣고, **확인하지 못한 항목은
  지어내지 않고 null로 둔다** (UI에서 `–`로 표시). 현재 K-EXAONE 2.0·HyperCLOVA X SEED Think은
  가격이 공개돼 있지 않아 비워 두었다.
- 더미 리뷰: 모델당 26~410개 (`NODE_ENV !== 'production'`에서만 생성).
  괴리 배지가 실제로 작동하는지 눈으로 보려고, 일부 모델의 커뮤니티 성향을 벤치마크와
  일부러 어긋나게 잡아뒀다 (Grok 4.6 · Gemini 3.1 Pro = 스펙 우위 표본,
  DeepSeek-V4-Pro · Kimi K3 · GLM-5.3 = 체감 우위 표본).
- ⚠️ **벤치마크 수치는 여전히 예시 값이다.** 모델 목록과 스펙은 실제를 따랐지만,
  각 모델의 벤치마크 점수는 실측치가 아니다. 출처를 "시드 데이터(예시)"로 표기하고
  `/about`에 고지한다.

## 11. 비기능 요구사항

**성능**
- 홈 랭킹은 `ModelScore` 인덱스 단일 쿼리로 해결. 리뷰 테이블을 런타임 집계하지 않는다.
- 랭킹/상세는 ISR (`revalidate: 300`), 리뷰 작성 시 `revalidatePath`로 무효화.
- LCP < 2.5s 목표. 목록 이미지는 로고 SVG만 사용.

**어뷰징 방지 (MVP 최소선)**
- 익명 리뷰 불가 — OAuth 로그인 필수
- 1인 1모델 1리뷰 (DB 유니크 제약)
- 리뷰 작성 rate limit: 사용자당 10분 5건
- 한줄평 최대 500자 + 서버측 sanitize (XSS)
- 리뷰 신고 / 어드민 모더레이션은 **Out of scope**

**보안**
- 모든 mutation은 서버에서 세션 검증 후 소유권 확인 (`review.userId === session.user.id`)
- Prisma 사용으로 SQL 인젝션 회피, 정렬 파라미터는 화이트리스트 매핑
- `.env` 값은 클라이언트로 새지 않게 `NEXT_PUBLIC_` 접두어 사용 금지 목록 명시

**접근성**
- 티어를 **색으로만** 구분하지 않는다 — 별 마크 형태 + 텍스트 라벨 동반 (색각 이상 대응)
- 별점 입력은 라디오 그룹 시맨틱 + 키보드 조작 가능
- 다크 배경 대비 4.5:1 이상 유지

**반응형**
- 모바일에서 랭킹 행은 2줄로 재배치, 비교 페이지는 가로 스크롤 표

---

## 12. MVP 범위

### In scope
- [x] 랭킹 조회 (점수 타입 토글 · 국가 필터 · 카테고리 탭 · 검색 · 무한 스크롤)
- [x] 모델 상세 (듀얼 스코어 · 괴리 배지 · 카테고리 breakdown · 스펙 · 벤치마크 원본)
- [x] 리뷰 CRUD (항목별 5점 척도 + 한줄평)
- [x] OAuth 로그인 (GitHub, Google)
- [x] 모델 비교 (최대 3개)
- [x] `/about` 점수 산정 방식
- [x] 시딩 데이터 + 어댑터 인터페이스
- [x] 일일 순위 스냅샷 크론

### v2 목표 — RAG 기반 모델 추천 챗봇

용도를 말하면 가격·성능을 근거로 모델을 추천해 주는 대화형 인터페이스.

> 입력 예: *"사무 업무에 사용할 건데 어떤 모델이 좋아?"*
> 출력: 후보 2~3개 + 각각의 추천 이유(가격 / 카테고리 점수 / 컨텍스트 / 한국어 처리)와
> 근거가 된 모델 상세 페이지 링크.

- **검색 대상(코퍼스)**: 모델 스펙·점수(`model`, `model_score`, `benchmark_result`)와
  커뮤니티 한줄평(`review.comment`). 한줄평이 핵심 자산이다 —
  "문서 정리에 써보니 한국어 처리가 낫더라" 같은 문장은 벤치마크로는 절대 안 나온다.
- **왜 RAG인가**: 점수 테이블만 조회해 규칙 기반으로 추천하면 "코딩 1위는 X"밖에 못 한다.
  "사무 업무"처럼 카테고리에 딱 안 떨어지는 질의를 실제 사용 후기에 매칭하려면 검색이 필요하다.
- **가격 축을 반드시 넣는다**: 랭킹 화면에는 없는 축이다. "성능은 3위지만 가격이 1/10"이
  실제 의사결정에서 가장 자주 답이 되므로, 추천 근거에 항상 가격 대비를 포함한다.
- **선행 조건**: 진짜 리뷰가 쌓여야 한다. 시드 더미 리뷰로 만들면 그럴듯한 거짓말을 하게 된다.
- **경계**: 추천은 참고용이다. 답변에 근거 링크를 반드시 붙이고,
  모델 선택의 유일한 근거로 삼지 말라는 고지를 유지한다.

### Out of scope (v1 이후)
- 리뷰 신고·모더레이션·어드민 콘솔
- 리뷰 좋아요/댓글
- 모델 등록 요청 폼
- 점수 변화 시계열 차트
- 외부 벤치마크 자동 수집 실행 (인터페이스만 준비)
- 다국어 (한국어만)
- 라이트 테마

---

## 13. 결정 필요 / 열린 이슈

| # | 이슈 | 제안 |
|---|---|---|
| 1 | ~~목업의 `S/A` 문자 티어 vs 브랜드 4티어~~ | ~~**해소.** Figma를 기준으로 4티어(Prism/Gold/Silver/Bronze) 확정, 문자 배지 폐기~~ |
| 2 | 5점 척도의 100점 환산식 (`R/5*100` → 최저 20점) | 최저 20점이 "완전 별로"에 20점을 주는 게 어색하면 `(R-1)/4*100` 대안. **`R/5*100` 권장** (목업 점수대와 일치) |
| 3 | 신뢰 임계 `m` 초기값 | 30. 트래픽 붙으면 상향 |
| 4 | 카테고리 가중치 (코딩·추론 0.3 / 글쓰기·멀티모달 0.2) | 개발자 타깃 반영. 사용자가 직접 가중치를 조절하는 "내 취향 랭킹"은 v2 후보 |
| 5 | 한국 모델 데이터 확보 | Upstage Solar, LG EXAONE, Naver HyperCLOVA X — 공개 벤치마크가 적어 벤치마크 점수 결측 처리 정책 필요 (`데이터 없음` 표기, 종합에서 제외) |
| 7 | 국가 범위 = 미국·중국·한국 3개국 고정 | **확정.** 개발사(Developer)의 국적을 기준으로 판정하며, 모델 단위 국가 필드는 두지 않는다. 유럽(Mistral 등)은 등록 대상 제외 — 확장 시 `Country` enum에 값을 추가하고 필터 칩만 늘리면 되도록 설계 |
| 6 | 도메인 / 배포 | Vercel + Neon(or Supabase Postgres) |
| ~~11~~ | ~~ORM 선택~~ | ~~**변경.** Prisma → **Drizzle ORM**. Prisma는 엔진 바이너리를 `binaries.prisma.sh`에서 받는데 개발 샌드박스의 이그레스 정책이 이를 차단해 실행·검증이 불가능했다. Drizzle은 순수 TypeScript라 바이너리 의존이 없다. 스키마는 6절과 1:1 대응~~ |
| 12 | 레이트 리미터가 인메모리 | 다중 인스턴스로 배포하면 사실상 무력화된다. 프로덕션 전 Redis(Upstash)로 교체 필요 (`lib/rate-limit.ts`) |
| 13 | 시드 벤치마크 수치가 예시 값 | 실측치가 아니다. `/about`에 고지하고 있으나, 런칭 전 공개 리더보드 실측치로 교체해야 한다 |
| ~~8~~ | ~~별 애셋 확보 방식~~ | ~~**해소.** (B) SVG 컴포넌트 재구성으로 확정, `components/tier/` 3파일 구현 완료~~ |
| 9 | PRISM 그라데이션 토큰과 별 마크 색이 다름 | **이원화로 정리.** `TIER_GRADIENT`(`#7B68FF → #FFB868`)는 브랜드 보드에 적힌 값 그대로 배지·텍스트·필에 쓰고, 별 마크는 자체 멀티 휴 팔레트(cyan → blue → violet → magenta)를 쓴다. 하나의 2-스톱 그라데이션으로는 10패싯 입체감이 안 나온다 |
| 10 | 별 마크 하단·좌측 패싯 명도 | 초안은 Figma보다 과하게 어두워 하단 다리가 거의 검게 보였다. 패싯 3·4·5·6·7·8의 명도를 14~36% 올려 맞췄다. **Figma와 나란히 놓고 최종 확인 필요** |

---

## 14. 다음 단계 (Task 분해 예고)

1. 프로젝트 스캐폴딩 (Next.js + TS + Tailwind + Prisma + ESLint/Prettier)
2. 디자인 토큰 & 티어 컴포넌트 (별 마크 SVG 4종, 스코어 링, 배지)
3. Prisma 스키마 + 마이그레이션 + 시드 스크립트
4. 스코어링 엔진 (`lib/scoring/`) + 단위 테스트 ← **가장 먼저 테스트를 붙일 곳**
5. 랭킹 API + 홈 화면
6. 모델 상세 화면
7. Auth.js 연동 + 리뷰 CRUD
8. 비교 화면
9. `/about` + 크론 스냅샷
10. QA: ESLint / Playwright E2E / 로컬 서버 직접 검수

---

## 15. 구현 현황 (2026-09-08)

| 단계 | 상태 |
|---|---|
| 스캐폴딩 · 디자인 토큰 · 티어 컴포넌트 | 완료 |
| Drizzle 스키마 · 시드 | 완료 |
| 스코어링 엔진 + 단위 테스트 38개 | 완료 |
| 랭킹 API + 홈 (토글·국가·카테고리·검색·무한 스크롤) | 완료 |
| 모델 상세 (듀얼 스코어·괴리·breakdown·스펙·벤치마크 원본) | 완료 |
| 비교(최대 3개) · `/about` | 완료 |
| Auth.js + 리뷰 CRUD + 레이트 리밋 | 완료 |
| 일일 스냅샷 크론 · Artificial Analysis 동기화 크론 | 완료 |
| Vercel 배포 (icn1) + Supabase | 완료 |
| 더미 리뷰 제거 · 커뮤니티 빈 상태 | 완료 |
| QA — tsc / ESLint / vitest 38 / Playwright E2E 20 / 프로덕션 빌드 | 전부 통과 |

### 15.1 더미 리뷰 제거 (2026-09-08)

시드가 만든 리뷰는 실데이터가 아니다. 벤치마크는 Artificial Analysis에서 실제로
받아오는데 커뮤니티 점수만 조작된 숫자로 남아 있으면, 이 사이트에서 제일 중요한
"체감 vs 벤치마크 괴리"가 통째로 거짓말이 된다. 그래서 지웠다.

- `lib/demo-data.ts` — 삭제 범위를 `seed-user-%@tiera.local` 계정으로 **한정**한다.
  리뷰 테이블을 직접 비우지 않고 더미 **계정**을 지워 FK cascade로 리뷰를 떨어뜨린다.
  실제 사용자의 평가는 이 경로로 지워질 수 없다. 삭제 후 `recomputeCommunity()`로
  `model_score` 캐시를 다시 계산한다.
- `db/purge-demo.ts` (`npm run db:purge-demo`) — 로컬/수동 실행용 CLI.
- `POST /api/cron/purge-demo` — `CRON_SECRET` 보호. 미설정 503 / 불일치 401.
- 커뮤니티 점수가 하나도 없으면 홈은 `?type=BENCHMARK`로 307 리다이렉트한다.
  이때 `scope` · `country` · `q`를 **전부 유지한다** (초기 구현은 `scope`만 넘겨서
  검색어가 조용히 사라졌다).
- 결과 0건이어도 검색어나 국가 필터가 걸려 있으면 "평가가 없다"가 아니라
  "이 조건에 없다"로 보여준다. 두 상태를 합쳤다가 E2E에서 잡혔다.

남은 것: **OAuth 미설정** — 프로덕션에 `AUTH_GITHUB_ID` / `AUTH_GOOGLE_ID`가 없어
아무도 로그인할 수 없고, 따라서 첫 리뷰도 남길 수 없다. 더미를 지운 지금 이게
커뮤니티 점수가 채워지지 않는 유일한 병목이다.

### 15.2 GitHub OAuth 연결 (2026-09-09)

프로덕션에 로그인 수단이 없어 아무도 평가를 남길 수 없던 상태를 해소했다.
코드 변경은 없었다 — `auth.ts`가 이미 자격증명이 있을 때만 provider를 등록하도록
짜여 있어서, Vercel에 `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`을 넣고 재배포한 것이 전부다.

- OAuth App 콜백: `https://tiera-sable.vercel.app/api/auth/callback/github`
- 검증: `/login`에 GitHub 버튼 노출 + `/api/auth/csrf`가 토큰 반환
  (`AUTH_SECRET`이 없으면 이 경로가 500을 낸다. 그래서 이 엔드포인트를 헬스체크로 쓴다)
- 프로덕션 더미 리뷰 2,879건 삭제 완료

### 15.3 QA에서 잡은 버그 2건 (2026-09-09)

더미 리뷰를 지운 뒤 실제 화면을 확인하다가 나왔다. 둘 다 "리뷰가 0이 된 상황"을
가정하지 않아서 생긴 문제다.

**(1) 리뷰가 사라진 모델의 `status`가 CERTIFIED로 남는다**

`recomputeCommunity()`는 리뷰가 있는 모델만 루프를 돌며 상태를 갱신했다.
리뷰가 하나도 없는 모델은 `continue`로 빠져나가서, 예전에 CERTIFIED였던 값이
그대로 남았다. 더미 2,879건을 지운 뒤 리뷰 0개짜리 모델들이 "공인" 배지를 달고 있었다.

상태는 리뷰 수에서 파생되는 값이므로 리뷰가 사라지면 같이 내려가야 한다.
갱신을 루프 밖으로 빼고 대상 전체에 한 번에 적용하는 단일 UPDATE로 바꿨다.
같은 작업에서 루프 안의 모델별 `COUNT` 쿼리(N+1)도 그룹 집계 한 번으로 접었다.

**(2) 벤치마크 탭이 표본을 "리뷰 N개"로 표기한다**

`model_score.sample_count`는 점수 종류에 따라 의미가 다르다. 커뮤니티는
"리뷰를 쓴 사람 수", 벤치마크는 "집계에 쓴 벤치마크 종류 수"다. 그런데 UI가
둘 다 "리뷰 N개"로 찍어서, 리뷰가 0건인데 벤치마크 탭에 "리뷰 5개"가 떴다.
없는 평가가 있는 것처럼 보이는, 이 사이트에서 제일 하면 안 되는 종류의 거짓말이다.

벤치마크 탭은 "벤치마크 N종"으로 표기하고, 리뷰 수에서 파생되는 표시
(공인/평가 중 배지, 점선 링)는 커뮤니티 탭에서만 렌더한다.
회귀 테스트를 `tests/e2e/ranking.spec.ts`에 추가했다.

## 16. 데이터 소스 로드맵

### 16.1 사람 평가 축 — LMArena로 전환 (예정)

커뮤니티 점수를 시드 더미로 채우면 이 사이트의 핵심인 "체감 vs 벤치마크 괴리"가
통째로 거짓말이 된다. 그래서 실제 사람 투표 데이터를 쓴다.

- 출처: `lmarena-ai/leaderboard-dataset` (HuggingFace datasets-server, 인증 불필요)
- 라이선스: **CC BY 4.0 — 출처 표기 필수** (Artificial Analysis와 동일 패턴)
- 핵심 필드: `rating`(Bradley-Terry), `vote_count`, `organization`, `category`
- `vote_count`가 베이지안 보정식의 `v`에 그대로 들어간다. 스코어링 엔진 재사용 가능.
- 카테고리 매핑: `overall`→OVERALL, `coding`→CODING, `creative_writing`→WRITING,
  `math`→REASONING, `vision` 컨피그→MULTIMODAL. 추가로 `korean` 카테고리가 있어
  "한국어 성능" 스코프를 만들 수 있다.
- 탭 라벨을 "커뮤니티 평가" → "사람 평가(LMArena)"로 바꾼다. Tiera 자체 리뷰와
  아레나 투표는 성격이 달라 합산하지 않는다. 자체 리뷰는 모델 상세 섹션으로 두고,
  쌓이면 별도 탭으로 승격한다.

**한계(반드시 표시):** LMArena 등록 개발사 27곳에 한국 회사가 없다.
LG·업스테이지·네이버·카카오 모델은 아레나 데이터가 아예 없어서 "아레나 미참여"로
표기하고 벤치마크 점수만 보여준다. `korean` 카테고리는 "한국어 프롬프트" 분류이지
"한국 모델" 분류가 아니라서 이 공백을 메우지 못한다.

### 16.2 국내 커뮤니티 수집 — 보류 (검토 완료)

한국 모델의 사람 평가 공백을 국내 커뮤니티로 메우는 안을 검토했고, 보류한다.

| 경로 | 판정 | 근거 |
|---|---|---|
| 네이버 검색/데이터랩 API | 불가 | 2026-09-07 개정 약관이 검색 결과의 저장·캐싱, AI 활용, 제3자 제공, 수익화를 금지 |
| 카카오 다음 검색 API | 불가 | 운영정책 5조 30호 — 사전 승낙 없는 복제·변경·사용 금지 |
| 디시·클리앙·OKKY·에펨코리아 | 제외 | robots.txt가 ClaudeBot·GPTBot·anthropic-ai를 명시 차단 |
| 아카라이브·루리웹 | 가능하나 보류 | AI봇 차단은 없음. 다만 노이즈 대비 신호가 티어를 정당화할 수준이 아니고 크롤러 유지보수 부담이 크다 |
| GeekNews RSS | 가능하나 보류 | 공식 Atom 피드 존재. 개발자 편향이 크고 재배포 라이선스 조항이 약관에 없다 |

법적 판단 근거: 잡코리아 v 사람인(서울고법 2016나2019365)은 **원문의 상당 부분을
복제해 재현**한 것을 DB제작자 권리 침해로 봤고, 야놀자 v 여기어때(대법 2021도1533)는
기술적 보호조치 없는 공개 API 수집을 무죄로 봤다. 즉 위험은 "긁는 행위"보다
**"원문을 저장·재현하는 것"**에 있다. 훗날 수집하더라도 원문은 저장·표시하지 않고
집계 수치만 산출하고 원본 링크로만 연결하는 설계를 전제로 한다.

**대신 채택한 방향:** 남의 커뮤니티를 긁는 대신 이 사이트가 그 커뮤니티가 된다.
GitHub OAuth를 붙여(15.2) 한국 사용자가 EXAONE·Solar를 직접 평가하게 하는 쪽이
어디서도 못 구하는 데이터이고 약관 리스크도 없다.

### 16.3 한국 모델 보조 지표 — HuggingFace 채택도 (예정)

- 출처: HuggingFace Hub API (`/api/models`), 공식·무료
- 지표: `downloads`, `likes`
- **오픈웨이트 모델만 잡힌다.** GPT·Claude·Gemini는 HF에 없으므로 통합 랭킹 축으로
  쓸 수 없다. 모델 상세의 "오픈웨이트 채택도"로만 표기한다.

## 17. 검색 노출(SEO)

### 17.1 왜 이 사이트는 롱테일이 핵심인가

이 사이트의 검색 유입은 "AI 티어표" 같은 대표 질의가 아니라 **개별 모델 질의**에서
나온다. "EXAONE 4.5 성능", "Claude Opus 5 벤치마크", "Solar Pro 4 후기" 같은
질의가 모델 상세 페이지 302개에 각각 대응한다. 그래서 sitemap에 모델 상세를
전부 올리고, 상세 페이지의 title·description·구조화 데이터를 개별로 생성한다.

### 17.2 구현

| 항목 | 파일 | 비고 |
|---|---|---|
| 사이트 절대 URL 해석 | `lib/site.ts` | `NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → localhost 순. `VERCEL_URL`은 배포마다 바뀌므로 canonical에 쓰지 않는다 |
| robots.txt | `app/robots.ts` | `/api/`·`/login` 차단, sitemap 위치 명시 |
| sitemap.xml | `app/sitemap.ts` | DB에서 발행된 모델을 읽어 생성(`revalidate = 3600`). 빌드 타임 고정이면 동기화로 늘어난 새 모델이 색인되지 않는다 |
| 루트 메타데이터 | `app/layout.tsx` | `metadataBase`, title template, OG/Twitter, 서치 콘솔 확인 코드(환경변수) |
| OG 이미지 | `app/opengraph-image.tsx` | `next/og`로 요청 시 생성. 정적 PNG면 디자인 토큰이 바뀔 때마다 손으로 다시 만들어야 한다 |
| 구조화 데이터 | `lib/structured-data.ts`, `components/seo/JsonLd.tsx` | 홈=WebSite+SearchAction, 상세=SoftwareApplication |
| 회귀 테스트 | `tests/e2e/seo.spec.ts` | 5개 |

### 17.3 중복 문서 처리

홈은 `type`·`scope`·`country`·`q` 조합마다 URL이 갈라지는데 내용은 같은 목록이다.
그대로 두면 크롤러가 중복 문서로 보고 평가를 나눠 가진다.

- 목록 페이지의 canonical을 **루트(`/`)로 고정**한다.
- 검색 결과(`?q=`)는 무한히 생성되는 얕은 페이지라 **`noindex, follow`**로 뺀다.
  링크는 따라가되 그 페이지 자체는 색인하지 않는다.

### 17.4 구조화 데이터의 원칙 — 없는 별점은 넣지 않는다

`aggregateRating`은 **실제 리뷰가 1건 이상일 때만** 내보낸다.
리뷰가 0건인데 별점을 선언하는 것은 구조화 데이터 스팸이고, 적발되면 해당
도메인이 리치 결과에서 통째로 배제된다. 더미 리뷰를 지운 지금 이 조건이 실제로
동작하는 상태이며, E2E가 `ratingCount > 0`을 강제한다.

### 17.5 점수 없는 모델은 색인하지 않는다

Artificial Analysis는 이름은 알려주지만 평가 데이터가 없는 모델을 상당수 내려준다.
누락된 항목을 0으로 채우지 않기로 했으므로(10절), 이런 모델은 `model_score` 행이
아예 생기지 않는다. 실제로 발행된 모델 557개 중 랭킹에 오르는 건 302개뿐이고,
나머지 255개의 상세 페이지는 "데이터 없음"만 찍힌 빈 문서다.

이걸 그대로 sitemap에 올렸다가 발견해서 두 군데를 막았다.

- **sitemap**: `model_score` 행이 하나라도 있는 모델만 포함한다.
- **상세 페이지**: 점수도 벤치마크 원본도 없으면 `robots: noindex, follow`.
  페이지 자체는 살려둔다 — 직접 방문이나 내부 링크는 유효해야 하고,
  나중에 데이터가 들어오면 자동으로 색인 대상이 된다.

얇은 문서가 대량으로 색인되면 사이트 전체 평가가 깎이고 크롤링 예산도 낭비된다.
E2E가 "sitemap에 올린 페이지가 noindex인" 모순 상태를 잡는다.

### 17.6 sitemap 응답 시간에 상한을 둔다

Search Console 첫 제출에서 "가져올 수 없음"이 떴다. 확인해보니 sitemap 자체는
정상 응답하고 있었지만, 이 라우트는 콜드 스타트 + 원격 DB 연결이 겹칠 수 있는
구조다. 크롤러의 sitemap 페치는 인내심이 짧아서 한 번 느리면 실패로 처리한다.

DB 조회에 5초 상한을 걸고, 넘기면 정적 페이지만이라도 즉시 돌려준다.
불완전한 sitemap이 응답 없는 sitemap보다 낫다.

### 17.7 남은 것 (사람이 해야 하는 부분)

1. **Google Search Console** 등록 → `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`에 코드 입력 → sitemap 제출
2. **네이버 서치어드바이저** 등록 → `NEXT_PUBLIC_NAVER_SITE_VERIFICATION` → sitemap 제출.
   한국인 대상 사이트라 구글보다 우선순위가 낮지 않다
3. **커스텀 도메인.** 프로덕션 `.vercel.app` 주소도 색인은 되지만, 공유 서브도메인이라
   자체 도메인 대비 불리하다. 도메인을 붙이면 `NEXT_PUBLIC_SITE_URL`을 갱신한다

## 18. 익명 평가 (2026-09-09)

"익명"에는 두 가지가 있고, 둘은 전혀 다른 물건이다.

- **표시 익명** — 로그인은 하되 목록에 이름을 감춘다
- **인증 없는 익명** — 로그인 없이 평가를 받는다

**표시 익명만 채택한다.** 인증 없는 익명은 1인 1회 제약을 강제할 방법이 없어서,
한 사람이 원하는 만큼 점수를 밀어 넣을 수 있다. 그 순간 커뮤니티 점수는 여론이 아니라
조작 결과가 되고, 이 사이트의 존재 이유인 "체감 vs 벤치마크 괴리"가 무의미해진다.
더미 리뷰를 지운 것과 같은 이유다.

### 구현

- `review.is_anonymous` 컬럼 추가 (`db/migrations/0001_*.sql`).
  작성자(`user_id`)는 그대로 저장하므로 `review_user_model_uq` 제약과 소유권 검증이
  전혀 영향을 받지 않는다.
- **익명 처리는 SQL에서 한다.**

  ```sql
  CASE WHEN r.is_anonymous THEN NULL ELSE u.name END AS author_name
  ```

  UI에서만 가리면 이름이 API 응답 JSON에 그대로 실려 나가서 개발자도구만 열면 보인다.
  아예 내보내지 않는 것이 유일하게 맞는 처리다.
- 폼의 체크박스는 수정 시에도 이전 선택을 유지한다(`getMyReview`가 값을 함께 반환).
- **화면에서도 독립적으로 막는다.** 표시명은 `displayAuthorName()`을 거치고,
  이 함수는 `isAnonymous`가 참이면 서버가 이름을 내려주더라도 무시한다.
  쿼리 한 겹만 두면 그 쿼리가 회귀하는 날 이름이 그대로 화면에 찍힌다.
  단위 테스트에 "서버가 이름을 내려준 경우"를 케이스로 넣어뒀다.
- E2E가 두 가지를 동시에 본다: 화면에 이름이 없을 것, **그리고 응답 본문에도 없을 것.**
  후자가 진짜 검증이다.

## 19. 배포 시 마이그레이션 (2026-09-09)

### 19.1 왜 빌드에서 도는가

운영 DB 접속 주소는 Vercel에 **Sensitive**로 저장돼 있다. Sensitive 변수는
정의상 다시 읽을 수 없다 — 대시보드에서도, `vercel env pull`로도 안 나온다.
실제로 `vercel env pull`을 돌려보니 Config로 저장한 변수 하나만 내려왔다.

즉 **로컬에서 운영 DB에 마이그레이션을 돌릴 방법이 사실상 없다.** 컬럼을 추가할
때마다 Supabase 콘솔을 열어야 하고, 잊으면 없는 컬럼을 조회하는 코드가 배포돼
런타임 500이 난다. 원인 찾기도 어렵다.

빌드 컨테이너 안에서는 그 값이 정상적으로 주입된다. 그래서 마이그레이션을
빌드 앞단에 붙였다.

```json
"buildCommand": "npm run db:migrate:deploy && next build"
```

`&&`인 것이 중요하다. 마이그레이션이 실패하면 빌드가 멈추고 배포가 나가지 않는다.
서비스는 이전 버전 그대로 살아 있다. 스키마와 코드가 어긋난 채 배포되는 것보다 낫다.

### 19.2 실행 조건 (`db/migrate-deploy.ts`)

| 상황 | 동작 |
|---|---|
| 로컬 빌드 (`VERCEL` 없음) | 건너뜀 — 빌드가 DB를 요구하면 DB 없이 빌드만 확인할 수 없다 |
| 프리뷰 배포 (`VERCEL_ENV !== production`) | 건너뜀 — 브랜치 하나 띄울 때마다 운영 스키마가 바뀌면 안 된다 |
| 프로덕션인데 주소 없음 | **실패** — 조용히 넘기면 첫 요청에서 죽는다 |
| 프로덕션 + 주소 있음 | 마이그레이션 실행 |

빌드는 재시도·롤백으로 여러 번 돌 수 있으므로 마이그레이션 SQL은 재실행에
안전하게 쓴다(`ADD COLUMN IF NOT EXISTS` 등).

### 19.3 곁다리로 잡은 것 — import 시점 예외

이 작업 중에 `db/index.ts`의 주석이 사실과 다른 것을 발견했다.
"프록시로 감싸서 import만으로는 아무 일도 안 난다"고 적혀 있었지만, 실제로는
`drizzle()`이 생성 시점에 프로퍼티를 읽고 그 접근이 풀 생성을 트리거한다.
**주소가 없으면 import에서 던진다.**

판별용 접근에 `undefined`를 돌려주는 식으로 우회해봤지만 drizzle이 그 값을
실제로 쓰기 때문에 빌드가 다른 곳에서 깨졌다. 그래서 동작은 그대로 두고
주석을 사실에 맞게 고쳤다.

대신 두 가지를 정리했다.

- 주소 해석 함수를 부작용 없는 `db/url.ts`로 분리했다. 마이그레이션 스크립트처럼
  "주소만 알면 되는" 코드가 풀 생성 경로를 끌고 들어와 raw 스택으로 죽던 문제가 사라진다.
- `app/sitemap.ts`는 `db`를 최상단이 아니라 `try` 안에서 동적 import한다.
  최상단 import는 예외가 try 밖에서 나기 때문에, DB 장애 시 정적 페이지로
  폴백하려던 17.6의 설계가 실제로는 동작하지 않았다.

## 20. 실패 처리 점검 (2026-09-09)

"DB가 죽으면 화면이 어떻게 되나"를 기준으로 전체를 훑고 빈 곳을 메웠다.

### 20.1 에러 경계가 없었다

`app/error.tsx`도 `app/global-error.tsx`도 없었다. 서버에서 예외가 나면 Next 기본
화면("Application error: a client-side exception has occurred")이 그대로 떴다.
실제로 배포 초기에 이 화면을 본 적이 있다.

- `app/error.tsx` — 헤더·푸터는 살아 있는 채로 안내와 **다시 시도** 버튼을 준다.
- `app/global-error.tsx` — 루트 레이아웃 자체가 깨졌을 때. 레이아웃을 대체하므로
  html/body를 직접 그리고, 테마 변수도 못 쓴다고 보고 색을 인라인으로 박는다.

**원문 메시지는 화면에 찍지 않는다.** 서버 예외에는 SQL이나 접속 정보가 섞여 나올
수 있다. 대신 Next가 붙여주는 `digest`를 보여준다 — 이 값으로 서버 로그에서
해당 예외를 정확히 찾을 수 있다.

DB를 실제로 내리고 확인했다. 헤더·푸터가 유지된 채 안내와 digest가 렌더된다.

### 20.2 리뷰 목록 새로고침이 조용히 실패했다

`ReviewSection.load()`가 `try/finally`만 있고 `catch`가 없었다. 정렬을 바꿨는데
요청이 실패하면 예외는 삼켜지고 목록은 그대로 남는다. 사용자는 정렬이 반영된 줄
알고 **옛 목록을 새 결과로 착각한다.** 잘못된 데이터를 보여주는 쪽이 아무것도 안
보여주는 쪽보다 나쁘다.

`res.ok`를 먼저 확인하고(500 본문은 JSON이 아닐 수 있어 바로 `json()`을 부르면
파싱 예외로 원인이 가려진다), 실패 시 안내와 재시도 버튼을 띄운다.

### 20.3 로딩 스켈레톤 — 그리고 그것이 깨뜨린 것

홈은 요청마다 DB를 읽는 동적 페이지라, 느릴 때 화면이 통째로 비어 있었다.
스켈레톤을 넣었더니 **"없는 모델은 404" 테스트가 200을 받으면서 깨졌다.**

`loading.tsx`는 해당 세그먼트와 **그 하위 전체**를 스트리밍으로 바꾼다.
스트리밍은 본문보다 헤더가 먼저 나가므로, 뒤늦게 호출된 `notFound()`가 상태
코드를 404로 바꾸지 못한다. 없는 페이지가 200을 주면 검색엔진에는 soft 404로
잡혀 17장에서 맞춰둔 색인 설정까지 망가진다.

`(home)` 라우트 그룹으로 옮겨 적용 범위를 홈으로만 좁혔다. 라우트 그룹은 URL에
영향을 주지 않는다. 회귀 테스트를 `tests/e2e/seo.spec.ts`에 넣었다.

### 20.4 이미 되어 있던 것

- `/compare` — 슬러그가 없거나 1개면 안내 화면 (`models.length < 2`)
- `/models/[slug]` — 없는 모델은 `notFound()`
- 랭킹 무한 스크롤 — 실패 시 재시도 버튼
- 크론 3종 — `CRON_SECRET` 미설정 503 / 불일치 401, 수집 실패 시 아무것도 지우지 않음
- `app/sitemap.ts` — DB 실패 시 정적 페이지만 200으로 (19.3에서 동적 import로 고쳐 실제 동작하게 됨)
- 테마 초기화 — localStorage 접근을 try/catch로 감쌈

### 20.5 남은 것

- **레이트 리미터가 인메모리다.** 서버리스에서는 인스턴스마다 카운터가 따로 생겨
  사실상 제한이 없다. 실트래픽 전에 Redis로 교체해야 한다 (`lib/rate-limit.ts`).

## 21. 첫 화면을 벤치마크로 (2026-09-09)

첫 실사용 평가가 들어온 직후 홈이 이렇게 떴다.

```
커뮤니티 평가 · 종합 기준 · 2개 모델
```

벤치마크 탭에는 302개가 있는데, 처음 들어온 사람은 2개짜리 랭킹을 본다.
리다이렉트 조건을 "커뮤니티 점수가 **하나라도** 있으면 커뮤니티 탭"으로 잡은 탓이다.
리뷰가 0개인 경우만 생각했고 2개인 경우를 생각하지 않았다.

**기본 점수 종류를 벤치마크로 바꿨다.** 첫 화면은 항상 채워져 있어야 한다.

덕분에 `hasCommunityScores()` 조회와 307 리다이렉트가 통째로 필요 없어졌다.
`/`가 곧 벤치마크 랭킹이므로 sitemap의 `/?type=BENCHMARK` 항목도 중복이라 뺐다.

### 21.1 기본값은 한 곳에만 둔다

바꾸면서 같은 기본값이 **세 군데**에 흩어져 있는 것을 발견했다 —
`lib/params.ts`(서버), `Header`(탭 강조), `RankingList`(표본 라벨).
서버만 벤치마크로 바꿨더니 서버는 벤치마크 데이터를 그리는데 탭은 커뮤니티가
켜지고 행에는 "공인 · 리뷰 7개"가 붙는, 화면 안에서 앞뒤가 안 맞는 상태가 됐다.

`DEFAULT_SCORE_TYPE`을 `lib/params.ts`에 두고 세 곳 모두 `parseScoreType()`을
쓰게 했다. 클라이언트 컴포넌트도 이 모듈을 쓸 수 있다 — 타입만 import하므로
번들에 DB 코드가 딸려오지 않는다.

## 22. 점수 종류 전환을 화면 중앙으로 (2026-09-09)

전환 토글이 헤더 우측에, 테마 버튼·로그인과 나란히 있었다. 두 순위를 나란히 놓고
그 차이를 보는 게 이 사이트의 전부인데, **그 축이 유틸리티 버튼처럼 보였다.**
구석의 작은 토글은 아무도 누르지 않는다.

### 22.1 목록 위 두 칸 스위치

`components/ranking/ScoreTypeSwitch.tsx`를 만들어 필터 위로 올렸다.
각 칸에 **모델 수와 한 줄 설명**을 붙인다.

```
┌──────────────────┬──────────────────┐
│ 벤치마크    302개 │ 커뮤니티 평가  2개 │
│ 공개 시험 성적    │ 써 본 사람들의 체감 │
└──────────────────┴──────────────────┘
```

"지금 무슨 순위를 보고 있는지"와 "반대쪽에는 뭐가 있는지"가 동시에 보인다.
개수는 `getScoreTypeTotals()`가 **현재 필터를 그대로 적용해서** 센다 —
"한국 모델만" 상태인데 전체 개수가 떠 있으면 눌렀을 때 나오는 결과와 어긋난다.
목록 조회와 서로 의존하지 않으므로 `Promise.all`로 함께 던진다.

스위치가 개수를 표시하게 되면서 그 아래 있던
`벤치마크 · 종합 기준 · 19개 모델` 줄은 같은 말의 반복이 되어 지웠다.
점수 종류는 스위치가, 카테고리는 탭의 선택 상태가 이미 말해준다.

### 22.2 테마 토글을 아이콘 하나로

라이트·다크·시스템 세 버튼이 항상 펼쳐져 헤더 폭을 차지하고 있었다.
하루에 한 번 쓸까 말까 한 설정이다. 아이콘 하나 + 드롭다운으로 접었다.

옵션 버튼은 접힌 상태에서도 `role="radio"`와 `title`을 유지한다 —
접근성 트리와 E2E 선택자가 둘 다 그 속성에 걸려 있다.
E2E는 "펼치고 고르는" 헬퍼로 감쌌다.

### 22.3 로고 옆 설명 문구 제거

전환을 옮기면서 로고 옆 문구를 `AI 모델 커뮤니티 평가`에서
`벤치마크 vs 체감 평가`로 고쳤다. 기본 탭이 벤치마크가 됐으니 문구도 맞춰야
한다고 봤는데, **바로 아래 스위치가 두 축을 이름과 개수까지 말하고 있어서
같은 문장이 화면에 두 번 나왔다.** 실사용 화면을 보고서야 드러났다.

문구를 아예 뺐다. 헤더는 **로고 / 검색 / 유틸(테마·계정)** 세 덩어리가 되고,
검색 입력이 빈 폭을 가져간다. 사이트 성격은 `<title>`과 OG 이미지가 이미
"벤치마크 vs 체감 평가"로 말하고 있으므로 화면에서 또 말할 필요가 없다.

### 22.4 로고 정렬 — 원인은 별이 아니라 글자였다

로고 별과 "Tiera" 글자의 수평이 안 맞아 보였다.

처음엔 별 도형을 의심했다. 도형의 세로 범위가 70~412(중심 241)로 512 박스의
중앙(256)보다 15만큼 위에 있어서, `items-center`로 박스를 정렬하면 별만 떠
보일 것 같았다. viewBox를 `0 -15 512 512`로 내려 도형을 박스 한가운데 맞췄더니
**오히려 별이 1px 내려앉았다.**

도형이 위로 치우친 건 실수가 아니라 광학 보정이었다. 5각 별은 위가 뾰족한 점
하나, 아래가 두꺼운 다리 둘이라 무게중심이 아래에 쏠린다. 정중앙에 맞추면 처져
보인다. 되돌리고 주석으로 남겼다.

진짜 원인은 글자 쪽이었다. `text-[17px]`는 글자 크기만 정하고 line-height는
기본값(약 1.5)이 남아 줄상자가 글자보다 훨씬 크다. 그 상자를 기준으로
정렬하니 글자가 별보다 아래로 내려앉았다. `leading-none` 한 줄로 해결됐다.

픽셀로 확인했다 — 별의 잉크 중심과 글자의 잉크 중심 차이 **0.0px**.

---

# 23. 방향 전환 — "AI 모델 순위표"에서 "AI 정보방"으로 (2026-09-16)

## 23.1 바뀐 목표

지금까지 Tiera는 **개발자가 API 모델을 고르는 순위표**였다.
앞으로의 목표는 **AI를 잘 모르는 사람이 와서 후기를 보고 실제로 써볼 수 있는 정보방**이다.

이 한 줄이 제품의 단위를 바꾼다.

> **일반인은 `gpt-5.6-sol`을 쓰지 않는다. `ChatGPT`를 쓴다.**

현재 수록된 302개는 전부 **API 모델명**이다 — 개발자가 코드에서 부르는 이름.
목표 사용자는 브라우저를 열고 제품을 쓴다. 두 층위가 다르다.
ChatGPT라는 **도구**가 내부적으로 `gpt-5.6-sol`이라는 **모델**을 쓴다.

그리고 대상이 LLM을 넘어선다. Snapdeck(발표자료 생성), 이미지·영상 생성 도구처럼
**모델이 아닌 AI 제품**이 포함된다. 이들에게는 컨텍스트 길이도, 토큰당 가격도,
벤치마크 점수도 없다.

## 23.2 폐기한 직전 계획 — LMArena 도입

바로 앞 단계에서 LMArena 데이터를 사람 평가 축으로 붙이기로 하고 어댑터까지 만들었다
(매칭률 실측: 우리 302개 중 약 37%가 아레나 점수를 받을 수 있음). **보류한다.**

- LMArena에는 **API 모델만** 있다. Snapdeck도 Gamma도 미드저니도 없다.
- 이름이 `qwen3.5-122b-a10b`, `nvidia-nemotron-3-ultra-550b-a55b-nvfp4` 형태다.
  화면은 120개로 채워지지만 **"잘 모르는 사람"에게는 더 어려운 사이트가 된다.**

즉 "빈 화면을 채운다"는 문제는 풀지만 **목표에서는 멀어진다.**
어댑터와 테스트는 남겨둔다 — 개발자용 모델 랭킹(23.5)에서는 여전히 유효하다.

## 23.3 데이터 모델 — 도구가 모델을 품는다

새 엔티티 `tool`을 만들고, 기존 `model`이 그 아래로 들어간다.

```
tool (ChatGPT)
 ├─ model (gpt-5.6-sol)
 ├─ model (gpt-5.5)
 └─ model (o3)

tool (Snapdeck)          ← 모델 없음. 그래도 도구로 존재한다
```

### tool 테이블 (일반인용 정보)

| 컬럼 | 설명 |
|---|---|
| `slug`, `name` | chatgpt, ChatGPT |
| `developer_id` | 기존 developer 재사용 |
| `purpose` | **용도** — 대화 / 발표자료 / 이미지 / 영상 / 글쓰기 / 코딩 / 검색 / 음성 / 문서 |
| `summary` | 한 줄 설명 — "뭘 해주는 도구인지" |
| `how_to_start` | 시작하는 법 (가입·설치·첫 사용) |
| `pricing_kind` | 무료 / 부분 무료 / 유료 |
| `price_note` | "월 $20부터" 같은 자유 문구 |
| `korean_level` | 한국어 지원 정도 |
| `site_url`, `platforms` | 웹 / 앱 / 데스크톱 / 확장 |

`model`에는 `tool_id`(nullable)를 추가한다. null이면 도구에 묶이지 않은 API 전용 모델이다.

**분류축이 바뀐다.** 기존 `category`(코딩/글쓰기/추론/멀티모달)는 모델의 능력 축이다.
도구는 **용도**로 찾는다 — 사용자는 "추론 능력이 좋은 것"을 찾지 않고
"발표자료 만들 것"을 찾는다.

## 23.4 매핑 비용을 규칙으로 줄인다

1번 안(도구가 모델을 품는 구조)의 유일한 약점은 **매핑을 사람이 관리해야 한다**는 것이다.
302개를 손으로 붙이면 유지가 안 된다. 그래서 손으로 붙이지 않는다.

**개발사 → 기본 도구 규칙을 두고, 예외만 손본다.** 현재 개발사는 12곳뿐이다.

```
OpenAI    → ChatGPT
Anthropic → Claude
Google    → Gemini
DeepSeek  → DeepSeek
...
```

수집(sync) 때 모델의 개발사로 `tool_id`를 채우고, 규칙으로 안 맞는 것만
예외 표에 적는다. **302개 매핑이 12개 규칙 + 소수의 예외로 줄어든다.**
사람이 채워 넣은 매핑은 수집이 덮어쓰지 않는다(기존 description·context 처리와 같은 원칙).

## 23.5 화면 — 두 입구

| 경로 | 대상 | 내용 |
|---|---|---|
| `/` | **일반인** | 도구 목록. 용도 탭으로 찾는다 |
| `/tools/[slug]` | 일반인 | 뭘 해주나 · 시작하는 법 · 가격 · 한국어 · 후기 · **이 도구가 쓰는 모델** |
| `/models` | 개발자 | 지금의 모델 랭킹이 여기로 이동 |
| `/models/[slug]` | 개발자 | 현행 유지 (벤치마크·스펙·괴리 배지) |

도구 상세의 "이 도구가 쓰는 모델" 섹션이 두 층을 잇는다. 일반인은 안 눌러도 되고,
궁금한 사람은 들어가서 벤치마크까지 본다.

**화면 언어를 바꾼다.** 도구 화면에는 `벤치마크 N종`, 베이지안, 괴리 배지가 나오지 않는다.
티어(PRISM/GOLD/…)와 별은 유지한다 — 오히려 비전문가에게 직관적이다.

## 23.6 평가 축 — 도구는 다른 것을 묻는다

모델의 4축(코딩·글쓰기·추론·멀티모달)은 도구에 맞지 않는다.
일반인이 궁금한 것은 능력 분해가 아니다.

| 축 | 질문 |
|---|---|
| **쉬움** | 처음 써도 할 만한가 |
| **결과물** | 나온 게 실제로 쓸 만한가 |
| **가격** | 값어치를 하는가 |
| **한국어** | 한국어로 잘 되는가 |

4축이라 기존 스코어링 엔진(카테고리 가중 평균 + 베이지안 보정 + 티어)을
구조 변경 없이 재사용한다. 리뷰·점수 테이블은 모델 쪽과 분리해 나란히 둔다
(`tool_review`, `tool_review_rating`, `tool_score`) — 축이 다르므로 한 테이블에
섞으면 enum이 뒤엉킨다.

1인 1도구 1리뷰, 익명 표시, 수정·삭제 권한은 모델 리뷰와 동일한 규칙을 따른다.

## 23.7 이행 순서

1. **스키마** — `tool` 테이블, `model.tool_id`, 도구용 리뷰·점수 테이블 (마이그레이션)
2. **시드** — 도구 20~30개를 손으로 채운다. 여기가 제품의 출발점이다
3. **매핑 규칙** — 개발사 → 도구 기본값, 수집 시 자동 적용
4. **화면** — `/`를 도구 목록으로, 기존 랭킹을 `/models`로 이동
5. **도구 상세** — 시작하는 법·가격·한국어·후기·모델 섹션
6. **QA** — 주석, tsc/ESLint/vitest/Playwright, 로컬 실사용 검수

**보류:** LMArena 적재(23.2). 어댑터·테스트는 코드에 남겨둔다.

## 23.8 구현 기록 — 1·2·3단계 완료 (2026-09-20)

### 시드에서 발견한 설계 문제 두 가지

**(1) Seedance는 도구가 아니라 모델이었다.**
사용자가 지목한 Seedance를 조사하니 바이트댄스의 영상 생성 *모델*이고,
사람이 여는 제품은 **Dreamina**였다. 23.3이 세운 도구/모델 구분이 시드 단계에서
바로 실증된 셈이다. 같은 검사를 목록 전체에 돌리자 **나노 바나나 2**(Gemini 안의
모델)와 **GPT-Image-2**(ChatGPT 안의 모델)도 같은 오류였다. 셋 다 도구 목록에서
빼고 각각 Dreamina·Gemini·ChatGPT 아래로 넣었다.
`tests/seed-tools.test.ts`가 모델 이름이 도구 slug로 섞이는 것을 막는다.

**(2) `purpose` 단일값이 목록을 거짓말하게 만든다.**
위 정리의 부작용으로 이미지 탭에서 ChatGPT·Gemini가 사라졌다. 그런데
"이미지 만들려면?"에 대한 가장 쓸모 있는 답이 **"이미 쓰는 챗GPT로도 된다"**이다.
기능별로 도구를 쪼개면 다시 모델 나열이 되고, 용도를 하나만 두면 목록이 사실과
어긋난다. 그래서 `tool.also_for`(용도 배열)를 추가했다.
대표 용도는 `purpose`, 겸하는 용도는 `also_for` — 목록은 둘의 합집합으로 거른다.

### 스키마에 추가한 것 (마이그레이션 `0002`, 전부 추가·파괴 없음)

| 항목 | 이유 |
|---|---|
| `pricing_kind`에 **`TRIAL`** | 런웨이 무료 125크레딧은 **일회성**이다. FREEMIUM으로 적으면 "무료로 쓸 수 있다"로 읽히고 사용자는 가입 후에야 안다 |
| `tool.origin` (KR/GLOBAL) | `developer.country`(US/CN/KR)로 대체 불가 — 캔바(호주)·사이스페이스(인도)가 안 들어간다. 우리 질문은 "어느 나라냐"가 아니라 "한국 건가" 하나다 |
| `tool.student_free` | 마감이 있는 혜택이라 시의성 자체가 방문 이유가 된다 |
| `korean_level`에 **`UNKNOWN`** | 확인 못한 걸 PARTIAL로 적으면 거짓말이고, 비우면 "한국어 안 됨"으로 읽힌다. 모르는 건 모른다고 화면에 쓴다 |
| `tool.maker` (text) | 도구 제작사 30여 곳을 developer 테이블로 못 받는다(country 3값 제약). `developer_id`는 **모델을 가진 제작사일 때만** 채우고, 23.4 자동 매핑이 그 컬럼을 탄다 |
| `tool.caution` | 무료로 오해하기 쉬운 것을 카드에 크게 띄운다 |

### 시드 정책 — 모델 시드와 다르다

- **지우고 다시 넣지 않는다.** slug 기준 upsert. 곧 붙을 `tool_review`가
  cascade로 날아가면 안 된다. `status`·`is_published`는 갱신 대상에서 제외
  (운영 중 내린 도구를 시드가 되살리면 안 된다).
- **더미 리뷰를 만들지 않는다.** 도구 목록은 처음부터 프로덕션에 올라가고
  로그인이 열려 있어 진짜 후기와 섞인다. 후기 0개로 시작한다.
- **가격 숫자를 박지 않는다.** 테스트가 `price_note`의 통화 표기를 막는다.

### 남은 것
4단계(`/`를 도구 목록으로, 랭킹은 `/models`로) · 5단계(도구 상세) · 6단계(QA).
실계정 확인 4건: 스냅덱 한글 품질, 구글 플로우 구독 필수 여부(공식 문서 상충),
Higgsfield 가격(출처 5배 차이), Dreamina 가격.

## 23.9 구현 기록 — 4·5단계 완료 (2026-09-20)

`/`가 도구 목록이 되고 모델 랭킹은 `/models`로 내려갔다. `/tools/[slug]` 상세 추가.

### 옮기면서 드러난 것

**`loading.tsx`의 soft-404 함정이 그대로 따라왔다.**
랭킹을 `/models`로 옮기면 스켈레톤도 따라가야 하는데, `app/models/loading.tsx`에
두면 `/models/[slug]`까지 스트리밍이 되어 `notFound()`가 404를 못 만든다.
예전에 `(home)` 그룹으로 풀었던 문제와 같은 것이라 같은 방식으로 풀었다 —
`app/models/(ranking)/`. 라우트 그룹은 URL을 바꾸지 않고 적용 범위만 좁힌다.

**클라이언트 컴포넌트 세 곳이 `/`를 박아 두고 있었다.**
`ScoreTypeSwitch`·`FilterBar`·`Header`의 `router.replace('/?...')`.
그대로 뒀다면 `/models`에서 필터를 누를 때마다 도구 목록으로 튕겼을 것이다.
셋 다 `usePathname()`으로 바꿨다 — 화면이 어느 URL에 붙어 있는지를
컴포넌트가 알 필요가 없다. E2E로 회귀를 고정했다.

**pg 드라이버가 커스텀 enum 배열을 파싱하지 않는다.**
`also_for`(`tool_purpose[]`)가 `'{VIDEO,AVATAR}'` 문자열로 온다. 타입 선언은
`ToolPurpose[]`라 컴파일은 통과하고 런타임 `.map()`에서 터진다 —
`/tools/[slug]` 프리렌더가 빌드 중에 이걸로 죽었다.
기존 `modalities`가 같은 문제를 이미 `parsePgArray`로 풀고 있어서 재사용했고,
헬퍼 주석에 원인을 적어 뒀다. `platforms`도 같은 처리.

**국산 우선 정렬이 첫 화면을 망쳤다.**
후기가 전부 0개라 2순위 정렬이 그대로 먹혀서, 국산 11개가 통째로 위로 쏠리고
첫 화면에서 ChatGPT·Claude·Gemini가 사라졌다. 잘 모르는 사람이 제일 먼저 찾을
것들이 스크롤 아래로 내려간 것이다. 2순위를 **용도 enum 순서**로 바꿨다
(CHAT이 첫 번째라 범용 챗봇이 맨 위, 목록 순서가 탭 순서와도 일치).
국산은 전용 필터가 따로 있으므로 기본 정렬까지 편들 이유가 없다.

### E2E에서 배운 것 — 로케이터는 `main` 안으로
스트리밍 중에는 본문이 `main` 바깥에 잠깐 복제된다. 전역 `locator('h1')`로 잡으면
그 찰나에 2개가 걸려 strict mode 위반으로 죽는다. 화면 버그처럼 보이지만 아니다.
기존 랭킹 테스트가 전부 `main ul > li`로 시작하는 것도 같은 이유였다.

### 검증
tsc / ESLint 0 errors / 단위 70 / **E2E 42 전부 통과**(도구 13개 신규).
`db/seed-tools-data.ts`를 E2E에서 직접 import해, TRIAL·PAID 도구의 주의사항이
화면에 실제로 뜨는지를 **문구를 베끼지 않고** 검사한다.

### 남은 것
6단계 QA, 그리고 도구 후기 기능 전체(작성 폼·API·`tool_score` 집계).
지금 상세의 후기 칸은 "준비 중"이라고 쓴다 — 빈 섹션보다 정직하다.

## 23.10 배포 공백 — 도구 시드는 자동으로 안 들어간다 (2026-09-20)

4·5단계를 끝내고 "다 됐나" 점검하다 잡은 것이다. **코드만 배포하면 홈이 빈다.**

`vercel.json`의 buildCommand는 마이그레이션만 돌린다. 모델은 수집 크론이 채우지만
**도구에는 수집원이 없다** — 목록이 `db/seed-tools-data.ts`, 즉 코드 안의 콘텐츠다.
그래서 마이그레이션만 나가면 `tool` 테이블이 빈 채로 배포되고, 홈 전체가
"아직 등록된 도구가 없습니다" 한 줄이 된다. 첫 화면이 통째로 죽는 것이다.

`db/seed-tools-deploy.ts`를 추가하고 buildCommand에 끼웠다:

```
db:migrate:deploy && db:seed-tools:deploy && next build
```

**매 빌드마다 돌아도 안전한 이유**는 시드를 처음부터 그렇게 설계했기 때문이다 —
slug 기준 upsert, `status`·`is_published`는 갱신 제외. 실제로 확인했다:
tool_review를 하나 넣고 시드를 다시 돌려 `신규 0 / 갱신 37`, 후기 보존.

**마이그레이션과 실패 정책을 일부러 다르게 뒀다.** 마이그레이션 실패는
"코드와 스키마가 어긋난 채 배포됨"이라 빌드를 세워야 하지만, 시드 실패는
"도구 설명이 한 배포 늦게 갱신됨"이다. 이미 떠 있는 목록은 그대로 살아 있으므로
배포 전체를 막는 게 오히려 손해다. 그래서 여기는 로그만 남기고 계속 간다.

### 같이 잡은 것
`process.argv[1].includes("seed-tools")`로 CLI 진입을 판단하면
`seed-tools-deploy.ts`에도 걸려서, 배포 스크립트가 직결 풀을 열기 전에
공용 풀로 시드가 먼저 돌아버린다. 파일명을 끝까지 맞추는 정규식으로 바꿨다.

## 23.11 도구 후기 — SPEC 23 완료 (2026-09-20)

`tool_review` 스키마만 있고 비어 있던 자리를 채웠다. 이제 도구도 후기를 받고
4축 점수가 집계된다. 커뮤니티 후기로 보는 AI 티어라는 제품의 본체가 도구 쪽에도 섰다.

### 모델 리뷰 스택과 합치지 않은 이유
축 enum이 다르다(`Category` vs `ToolAxis`). 한 함수·한 스키마로 묶으면
EASE 점수가 `model_score`에 들어가고 CODING 점수가 도구 후기로 들어가도
타입이 막아주지 못한다. 그래서 `lib/tool-reviews.ts`, `toolReviewInputSchema`,
`/api/tool-reviews/[id]`를 나란히 두되 **규칙은 그대로 복제**했다 —
익명은 SQL에서 처리, 소유권은 서버에서 검증, 후기 변경 시 반드시 재집계.

레이트 리밋 버킷도 분리했다. 키를 공유하면 모델 5개를 평가한 사람이
도구는 하나도 못 쓰게 된다.

### 가중치를 전부 같게 뒀다
모델의 `CATEGORY_WEIGHT`에는 "개발자 타깃이라 코딩·추론에 무게를 둔다"는 근거가
있었다. 도구에는 없다. "결과물이 가격보다 1.5배 중요하다"는 내가 정할 일이 아니고,
4축 점수는 어차피 따로 보여준다. 근거 없는 가중치는 편집자 취향을 종합 점수에
몰래 섞는 것이다. 후기가 쌓여 축 간 상관을 볼 수 있을 때 근거를 갖고 조정한다.

### 화면에서 잡은 것 — 보정이 있어도 표시 임계가 따로 필요했다
`TOOL_CONFIDENCE_M`을 10으로 낮춰두고 후기를 하나 넣어봤더니,
**보정 후 점수가 원점수와 정확히 같았다.** 당연했다 — 전체 평균 C가 그 한 명으로
만들어지므로 당길 곳이 없다. 수식은 맞는데 결과가 의미가 없다.

그 상태로 별과 티어를 띄우면 비전문가는 "이 도구는 실버 등급"으로 읽는다.
실제로는 "한 사람이 그렇게 말했다"인데도. `TOOL_MIN_REVIEWS_FOR_TIER = 3`을 두고
그 아래에서는 **티어 배지를 띄우지 않는다.** 숫자를 숨기는 게 아니라 단정하는
표시를 미루는 것이라, 축 점수와 후기 수는 그대로 보여주고 "후기 3개부터 티어를
매깁니다"라고 쓴다. 목록 정렬도 `score IS NOT NULL`이 아니라 이 임계로 판단한다 —
전자로 두면 후기 1개짜리가 37개 위에 앉는다.

도구에는 CERTIFIED/PROVISIONAL 상태를 아직 쓰지 않는다. 모델 임계(리뷰 30개)를
그대로 가져오면 37개 전부 영원히 '평가 중'이다.

### 구조화 데이터
후기 0개면 `aggregateRating`을 내보내지 않는다(모델과 같은 규칙).
`offers`는 `pricingKind === "FREE"`일 때만 0원으로 선언한다 — FREEMIUM·TRIAL을
0원으로 적으면 런웨이처럼 사실상 유료인 것까지 검색 결과에 "무료"로 광고하게 되고,
그건 카드에서 애써 구분한 것을 스스로 뒤집는 꼴이다.

### 검증
tsc / ESLint 0 errors / 단위 **86** / E2E **50**.
핵심 E2E는 "후기를 쓰면 점수가 실제로 계산되는가"다 — 폼이 뜨고 저장되는 것만
봐서는 부족하다. `recomputeToolScores` 호출을 빼먹어도 에러가 안 나기 때문이다.
삭제하면 점수 행도 같이 사라지는지(유령 점수)까지 본다.

## 23.11 점검 후 정리 (2026-09-26)

도구 모음으로 방향을 바꾼 뒤 남은 것들을 한 번에 훑었다. 보안·유지보수는 에이전트
둘에 나눠 맡기고, 화면은 모바일·라이트 모드로 직접 찍어 봤다.

### 고친 버그
- **로그인 뒤 외부로 튕기기(오픈 리다이렉트).** `callbackUrl`을 "/로 시작, //로 시작 안 함"으로만
  검사해서 `/\evil.com`이 통과했다(브라우저는 이걸 `//evil.com`으로 읽는다).
  `lib/safe-redirect.ts`로 옮기고 **URL을 실제로 풀어 origin을 비교**하게 했다.
- **후기 수정 시 익명 해제.** `isAnonymous ?? false`라서 필드를 뺀 PATCH 하나에 실명이 됐다.
  값이 들어왔을 때만 갱신한다.
- **동시 등록 시 500.** 확인→삽입 사이 틈으로 둘 다 통과하고 unique 제약에 걸렸는데,
  그 에러(23505)를 안 잡았다. `lib/db-errors.ts`로 409로 바꾼다.
- **OG 이미지 한글이 전부 네모(□).** next/og 기본 글꼴에 한글이 없다. 에이전트 점검에서도
  안 잡혔고, 이미지를 직접 열어봐서 알았다. Pretendard에서 문구에 쓰인 글자만 잘라
  `assets/og/`에 두고(각 5~6KB), 문구를 바꾸고 글꼴을 안 자르면 테스트가 깨지게 했다.
- **공유 카드에 이미지·사이트명이 빠짐.** Next는 페이지가 `openGraph`를 적으면 레이아웃
  값을 **합치지 않고 통째로 갈아끼운다.** `lib/site.ts` `shareMeta()`로 모든 페이지가
  같은 칸을 채우게 했다.
- **canonical 상속.** 레이아웃의 `canonical: "/"`를 물려받아 `/about`·`/login`이 "정본은 홈"이라고
  알리고 있었다. 레이아웃에서 빼고 페이지별로 적는다. `/login`·`/compare`는 noindex.

### 정체성
사이트 설명·기본 제목·OG가 전부 "AI 모델 티어표"였다. "어떤 AI를 써야 할지 모를 때"로
바꿨다. `/about`은 모델 점수 설명뿐이라 도구 카드에서 넘어온 사람이 자기가 본 점수의
설명을 못 찾았다 — 도구 점수(4축·보정·후기 3개 기준)를 맨 위에 두고, 숫자는 전부
상수에서 읽는다.

### 화면
- 상세의 "써보러 가기"를 주의사항 바로 아래로. 예전엔 본문 끝에만 있어서 모바일에서
  스크롤 60% 지점이었다. 주의사항보다 위로는 안 올린다 — 읽기 전에 나가면 소용없다.
- 모바일 용도 탭은 가로 스크롤(세 줄로 접혀 첫 화면을 다 먹었다).
- 검색 중에는 히어로를 접는다. 탭을 눌렀을 때는 안 접는다 — 누른 손가락 밑에서 화면이
  튀면 방금 뭘 눌렀는지 놓친다.

### 남긴 것 (외부 설정 필요)
- 요청 제한이 프로세스 메모리라 Vercel에선 인스턴스마다 따로 센다. 수정·삭제엔 제한이 없다.
  → Upstash 같은 공유 저장소가 필요하다.
- 보안 헤더(CSP·X-Frame-Options 등) 없음.
- 로고 0/42 — `npm run logos:fetch`를 네트워크 되는 곳에서 한 번 돌려야 한다.

## 23.12 도구 로고 (2026-09-26)

42개 중 41개에 로고를 넣었다. **직접 그리지 않고**, 각 서비스가 공개한 파비콘·앱 아이콘을
받아 여백만 자르고 96px로 맞췄다(`scripts/process-logos.py`, 출처는 그 파일 머리말).

- 작업 환경에서 서비스 도메인이 막혀 있어서 대부분 구글 파비콘 변환 서비스로 받았다.
  한 번 받아 `public/logos`에 두는 것이라 방문자 요청이 구글로 가지 않는다.
- 해상도가 낮았던 Claude·SciSpace·HeyGen·Copilot·Flow는 공식 페이지에서 직접 받았다.
  HeyGen은 워드마크에서 마크만 크롭했다.
- 클로바노트는 못 구했다 — 첫 글자 타일로 나간다.
- 타일은 테마와 상관없이 **흰 바탕**이다. 검은 글리프(ChatGPT·Midjourney)가 다크 모드에서 사라졌다.
- 128px로 받은 걸 96px로 줄이고 256색으로 압축해 합계 240KB → 81KB(홈에서 전부 한 번에 뜬다).
- 구글 플로우 공식 주소가 `labs.google/flow` → `flow.google.com`으로 넘어가 있어서 siteUrl을 고쳤다.
- `tests/logos.test.ts`: logoUrl과 파일이 서로 맞는지, 전부 96×96 PNG인지 본다.

## 23.13 웹사이트·포트폴리오 탭, 말로 만들어 올리는 도구 8종 (2026-10-05)

### 새 용도 WEBSITE
"포트폴리오 만들기"를 찾는 사람이 많은데, 윅스·프레이머 같은 도구는 코드를 한 줄도
보여주지 않는다. "코딩" 탭에 넣으면 코딩을 모르는 사람은 거기까지 찾아 들어가지 않는다.
그래서 용도를 하나 새로 만들었다(`tool_purpose`에 `WEBSITE`, CODE 앞).
- 대표 용도 WEBSITE: **재밋**(한국, 위븐) · **윅스** · **프레이머**
- 대표 용도 CODE + alsoFor WEBSITE: **구글 AI 스튜디오** · **볼트** · **레플릿** · **v0** · **베이스44**
  (코드를 짜서 배포까지 해주는 쪽. 러버블도 alsoFor에 WEBSITE를 추가)
- 감마·캔바·노션도 무료로 사이트 공개가 돼서 alsoFor에 WEBSITE를 넣었다.
- 탭 이름은 "웹사이트". "웹사이트·포트폴리오"로 두니 데스크톱에서도 탭이 두 줄로 넘어갔다.
  포트폴리오라는 말은 힌트 줄이 맡고, 검색은 별칭(aliases)에 "포트폴리오"를 넣어 잡는다.

### 뺀 것
- 아임웹: 2025-07-30에 무료 플랜이 없어지고 14일 체험만 남았다. 사업자용.
- Firebase Studio: 2026-06-22 신규 가입 중단, 2027-03-22 종료.
- Dora AI: 서비스 종료로 보인다(도메인이 열리지 않음). 한국 블로그에는 아직 추천이 많다.
- Rocket.new(일회성 크레딧), Rork(무료로는 디자인만), Same(요금 확인 불가).

### 정렬
용도 탭 안에서는 **그 용도가 본업인 도구를 먼저** 둔다. enum 순서만 따르면 감마(발표자료)가
웹사이트 탭 맨 위를 차지했다.

### 고친 사실
- 키로 무료 크레딧은 **매달 50개가 다시 찬다.** 9월 25일에 "한 번만 준다"고 적었던 건
  요금 페이지의 "perpetual Free tier"를 잘못 읽은 것이다("Usage limits reset at the start of
  each billing month"). priceNote를 고치고 caution을 지웠다.

### 정체성 — 순위표가 아니라 고르는 안내서
구글 검색에 아직 "AI 모델 티어표 | 벤치마크 vs 체감 평가"가 뜬다. 배포된 사이트는 이미 바뀌었고
(9월 26일), 구글이 예전에 긁어 간 사본이다. 두 가지를 했다.
- 검색 제목을 "나에게 맞는 AI 도구 찾기 | 무료·한국어·시작법 정리"로, 설명과 keywords에서도
  티어표·모델 순위를 뺐다. 화면 히어로("어떤 AI를 써야 할지 모를 때")는 그대로다.
- sitemap의 lastmod가 `created_at`이라 내용을 다 바꿔도 "안 바뀐 페이지"로 보였다.
  `tool.updated_at` + `content_hash`를 두고, 시드 내용이 실제로 바뀐 도구만 시각을 올린다.
  배포마다 now()를 넣으면 검색엔진이 lastmod를 믿지 않게 되기 때문이다.

## 23.14 글자·테마 정리 — "너무 화려하고, 다크가 덜 읽힌다" (2026-10-05)

피드백: 글자가 화려하다. 다크가 라이트보다 가독성이 떨어지고 차이가 심하다. "모르겠을 때"
그라데이션 글씨가 별로다. **라이트를 기준**으로 잡고 다크를 거기에 맞췄다.

- **히어로**: 그라데이션을 빼고 한 가지 색으로. 사이트에서 제일 먼저 읽는 말이 제일 읽기
  어려운 글자였다. 강조는 크기·굵기로만 한다.
- **움직임 정리**: 카드 순차 등장 애니메이션, 호버 시 들썩임·그림자·그라데이션 선을 뺐다.
  호버는 테두리 색만 바뀐다.
- **보라색 줄이기**: "한국" 배지와 한국 도구의 첫 글자 타일을 무채색으로. 보라는 "한국어 완벽"
  한 군데만 남겼다.
- **글자 크기**: 카드 설명 13→15px, 메타 11→13px, 배지 10→12px, 탭 12→13px,
  상세 본문 12→15px. 상세는 줄 길이를 46rem으로 묶었다.
- **다크 팔레트**: 수치상 대비는 원래도 높았다(본문 17:1). 문제는 거의 검정(#0d1117) 위의
  거의 흰 작은 글씨가 번져 보이는 것이었다. 바탕을 한 단계 올리고(#181a1f) 본문을 살짝
  낮췄다(#e6e8ec). 다크의 순백 로고 타일은 `brightness(0.9)`로 한 톤 낮췄다.
- **두 테마를 같은 비율로**: 카드 위 대비가 dim ≈ 9.5:1, mute ≈ 5.8:1로 두 테마가 같다.
  `tests/theme-contrast.test.ts`가 차이 1 미만을 지킨다 — 한쪽만 손보다 다시 벌어지면 깨진다.

## 23.15 디자인 수정 — 고르기 먼저, 견주기는 표로 (2026-10-06)

**왜:** 홈이 50장 카드 격자라 어디서부터 봐야 할지가 없었다. 또 카드마다 가격과 한국어가
다른 자리에 있어서, 비교하려면 눈이 카드 사이를 오가야 했다.

- **홈 첫 화면 (아무 조건 없음)**
  - 제목은 사이트가 던지는 질문 "무엇을 하려고 하세요?"다. 기존 문구("어떤 AI를 써야 할지
    모르겠을 때")는 설명 줄로 내렸다.
  - `TaskChooser`: 용도 11칸에 "한국에서 만든 도구" 1칸을 더해 12칸 격자다. 2·3·4열 모두
    빈칸 없이 찬다.
  - 칸은 링크(`/?for=X`, `/?origin=KR`)라 뒤로 가기와 새 탭이 된다. 각 칸에 개수, 한 줄
    설명, 대표 도구 로고 3개가 들어간다(본업 도구가 겸업 도구보다 먼저).
  - 그 아래 "전체 도구": 용도별 섹션이고, 섹션마다 `ToolList`를 쓴다.
- **고른 뒤 (용도·한국·검색)**
  - "← 하려는 일 다시 고르기" 링크, 갈래 이름 제목과 설명, 옆 갈래로 옮기는 작은
    탭(`PurposeTabs`)이 있다.
  - "한국에서 만든 것만" 토글은 이 화면에만 둔다. 지금 갈래를 유지하고, 숫자도 그 갈래
    안에서 센다.
- **`ToolList` (카드 → 표 행)**
  - 넓은 화면은 도구 / 하는 일 / 가격 / 한국어 네 열이다. 가격과 한국어가 같은 세로줄에
    서서 위아래로 훑기만 해도 비교된다.
  - 좁은 화면에서는 행이 접혀 이름 → 설명 → 가격·한국어 칩 순서로 쌓인다.
  - 색 규칙은 그대로다: 유료·체험만은 경고색, 완전 무료는 초록, 한국어는 '완벽'만 강조.
  - 행에 `data-purpose`(대표 용도)를 단다. 본업 우선 정렬을 E2E가 확인하는 근거다.
- **`ToolLogo`**
  - 목록, 고르기 칸, 상세가 같은 로고 타일을 쓴다(sm 24 / md 40 / lg 56px).
  - 로고가 없으면 이니셜 타일이다. 다크에서는 `--c-logo-filter`로 흰 타일 눈부심을 낮춘다.
- **도구 상세**
  - 첫 화면 순서: 로고(lg)와 이름 → 한 줄 소개(=뭘 해주나요, 17px) → 용도 칩(누르면 그
    갈래 목록) → 가격·한국어·쓸 수 있는 곳 요약 판 → 주의사항 → 써보러 가기.
  - "뭘 해주나요"는 섹션이 아니라 제목 아래 소개로 올렸다. 화면 낭독기용 제목(sr-only)은
    남겼다.
  - 나머지 섹션은 넓은 화면에서 제목 왼쪽 / 본문 오른쪽 2단이다.
  - 축별 점수 판에 `data-testid="axis-scores"`를 달아, 위쪽 요약 판(dl)과 구분한다.
- **삭제:** `components/tool/ToolCard.tsx`.
- **검증:** tsc, ESLint, vitest 116, Playwright 63 통과(첫 화면 고르기 테스트 추가). 라이트,
  다크, 모바일(390px) 스크린샷을 확인했다.

## 23.16 첫 화면은 고르기만, 목록은 스크롤하면 떠오르게 (2026-10-09)

**왜:** 첫 화면 바닥에 "전체 도구" 목록 머리가 걸쳐 보여서, 고르기 칸과 목록이 한꺼번에
눈에 들어왔다. 무엇부터 하라는 화면인지가 흐려졌다.

- **첫 화면 높이**: 질문과 12칸이 화면 높이(헤더 제외)를 채우고 세로 가운데에 선다.
  헤더 높이를 빼는 값은 데스크톱 4.25rem, 모바일 7.5rem(검색창이 한 줄 더 있다)이다.
- **바닥 안내**: "전체 도구 N개 둘러보기 ↓". 누르면 `#all-tools`로 내려간다.
- **모바일**: 칸 안의 로고 줄을 숨기고 여백을 줄여, 2열 6줄이 390×844 한 화면에 들어간다.
- **스크롤하면 떠오름** (`components/site/Reveal.tsx`)
  - 용도별 섹션마다 따로 감싼다. 목록 전체를 한 번에 띄우면 효과가 없다.
  - 서버 렌더는 보이는 상태다. 하이드레이션 뒤 "아직 화면 아래에 있는" 상자만 숨겼다가
    화면에 들어오면 0.5초 동안 아래에서 떠오른다. 이미 화면 안이면 건드리지 않는다.
  - 한 번 나타나면 다시 숨기지 않는다. 움직임 줄이기 설정이면 아무것도 숨기지 않는다.
  - opacity만 바꾸므로 낭독기·검색엔진·페이지 내 찾기는 목록을 그대로 본다.
- **검증:** E2E 3개 추가. 데스크톱 1280×800에서 12칸이 모두 화면 안이고 목록은 화면 아래,
  안내를 누르면 첫 섹션이 화면에 들어와 opacity 1. 휴대폰 390×844에서 12칸이 한 화면.
  움직임 줄이기 설정에서는 목록이 숨지 않음.

## 23.17 스크롤하면 목록이 점점 커지며 들어오게 (2026-10-09)

**요청:** "스크롤 효과 넣고, 아래 목록이 크기가 점점 커지게."

- **스크롤에 묶인 효과**(CSS `animation-timeline: view()`)라서, 시간으로 재생되지 않고 스크롤
  위치가 곧 진행도다. 멈추면 그 자리에 서 있고, 올리면 거꾸로 돈다.
  - `.scroll-grow`: 목록 제목과 용도별 섹션. 화면 아래로 들어올 때 86% 크기·25% 불투명에서
    시작해, 화면의 30%쯤까지 올라오면 원래 크기와 색이 된다. 기준점은 위쪽 가운데다.
  - `.scroll-recede`: 첫 화면의 질문과 12칸. 위로 밀려 나가며 94% 크기·35% 불투명으로 물러난다.
    뒤가 물러나야 목록이 앞으로 나오는 느낌이 산다.
- **지원하지 않는 브라우저**(파이어폭스 등)는 CSS 블록이 통째로 무시되고, 23.16의 JS
  떠오르기(`Reveal`)가 대신 돈다. 지원하면 JS 쪽은 꺼진다. 둘이 겹치면 덜컹거린다.
- **움직임 줄이기** 설정이면 둘 다 꺼진다.
- 글자 자체를 움직이거나 번쩍이게 하지 않는다(23.14 방향 유지). 상자의 크기와 투명도만 바뀐다.

## 23.18 "전체 도구 둘러보기"를 떠 있는 버튼으로 (2026-10-09)

- 첫 화면 바닥의 글줄을 `components/site/ScrollCue.tsx`로 바꿨다. 화면 아래 가운데에
  떠 있는 알약 모양 버튼이다. 화면 높이에 따라 바닥 밖으로 밀려나 안 보이던 문제도 없어진다.
- 목록 머리(`#all-tools`)가 화면에 들어오면 사라지고(opacity 0, 포커스 제외), 위로 다시
  올라가면 돌아온다.
- 누르면 목록 머리로 부드럽게 스크롤하고, 주소에 `#all-tools`를 남긴다. 움직임 줄이기
  설정이면 바로 이동한다. JS가 없어도 앵커 링크로 동작한다.
- 화살표만 천천히 오르내린다(`.tiera-float`). 글자는 움직이지 않는다.
- 첫 화면 아래 여백을 늘려(pb-16) 버튼이 마지막 줄 칸을 덮지 않게 했다.
- E2E: 버튼이 fixed로 떠 있고, 누르면 목록으로 가며 사라지고, 맨 위로 올리면 돌아오는지 확인.

- (같은 날 수정) 첫 화면 내용을 세로 가운데 정렬에서 **위쪽 붙임**으로 바꿨다. 키 큰 화면(약 950px)에서
  헤더와 제목 사이가 170px 넘게 비어 "패딩을 너무 줬다"는 인상이었다. 위 여백은 모바일 24px,
  데스크톱 40px. 화면 높이는 그대로 채워서, 남는 높이는 아래로 가고 목록은 첫 화면 밖에 둔다.

## 23.19 고르기 칸이 첫 화면 높이를 채우게 (2026-10-09)

**왜:** 위쪽 붙임(23.18 수정)으로 바꾸니 키 큰 화면에서 칸 아래가 휑하게 비었다.

- 넓은 화면(640px 이상)에서 첫 화면은 세로 flex이고, 격자가 남는 높이를 다 받아(`flex-1`)
  줄마다 똑같이 나눈다(`auto-rows-fr`). 칸이 풍선처럼 커지지 않게 격자 높이 상한은 46rem.
- `tall` 변형(`@custom-variant`, 너비 640px 이상 + 높이 820px 이상): 칸이 커지는 화면에서는
  안쪽도 같이 키운다. 이름 20px, 설명 14px, 개수 15px, 로고 36px, 여백 20px.
  칸만 커지고 안쪽이 그대로면 칸 속이 휑하다.
- 휴대폰은 그대로다(2열 6줄이 이미 한 화면을 채운다).
- E2E: 1048×940에서 칸 높이 160px 초과, 마지막 줄이 화면 바닥 100px 안까지 내려오는지.

## 23.20 AI 모델 티어표 페이지(/tiers) (2026-10-13)

**요청:** "티어도 따로 보여주면 좋겠는데" → 코딩만 따로, 별도 페이지, 토글 중에서 고민.
세 가지를 한 화면에 담았다: 별도 페이지 + 카테고리 탭(코딩 포함) + 목록/티어표 토글.

- **`/tiers`**: PRISM → GOLD → SILVER → BRONZE 네 줄. 줄마다 모델을 칩(이름·개발사·점수)으로
  늘어놓는다. 칩을 누르면 모델 상세로 간다. 빈 티어도 줄은 남기고 "이 조건에서는 없어요"라고 쓴다.
- 줄마다 앞의 18개만 펼치고 나머지는 `<details>`로 접는다. 동기화 모델이 수백 개라 브론즈가 끝없이 길어진다.
- 카테고리(종합·코딩·글쓰기·추론·멀티모달), 점수 종류(벤치마크·커뮤니티), 국가 필터는 `/models`의
  `FilterBar`·`ScoreTypeSwitch`를 그대로 쓴다. "코딩 티어표"는 별도 페이지가 아니라 이 페이지의 코딩 탭이다.
- **보기 전환** (`components/ranking/ViewSwitch.tsx`): `/models`와 `/tiers` 오른쪽 위에 "순위 목록 | 티어표".
  scope·type·country 쿼리를 그대로 넘겨서, 코딩 목록에서 누르면 코딩 티어표가 나온다.
- **입구**: 헤더 오른쪽 "티어표" 링크(현재 페이지면 굵게, `aria-current`), 홈 맨 아래 링크, sitemap.
- 점수 구간 표기는 "90점 이상 / 80~90점 / 65~80점 / 65점 미만"이다. 컷은 `TIER_CUT` 하나에서 나온다.
- E2E `tests/e2e/tiers.spec.ts` 5개: 네 줄 순서, 칩 점수가 줄 구간 안에 있는지, 칩 → 상세,
  코딩 탭과 목록↔티어표 왕복에서 scope 유지, 헤더 링크.

### 모델 최신화 점검 (같은 날)
- 프로덕션 `/models`는 Artificial Analysis 매일 동기화(`/api/cron/sync`)로 이미 최신이다.
  확인 시점 상위: Claude Opus 5.5, Claude Sonnet 5.5, Claude Fable 5.1, GPT-6 Astra, Gemini 4 Argon,
  GPT-6.1 Sol, Grok 4.7, Step 5 Preview 등. 도구 상세의 "이 도구가 쓰는 모델"도 새 모델까지 연결돼 있다.
- `db/seed-data.ts`의 모델 목록은 로컬 첫 실행용 예시라 9월 기준 그대로 둔다. 프로덕션 데이터에는 영향이 없다.

- (2026-10-13 수정) **실버 색이 투명했다.** `tierVar()`가 `var(--color-tier-silver)`를 가리켰는데, Tailwind v4는
  소스에 글자 그대로 나오는 테마 변수만 내보낸다. 실버만 어디에도 글자로 안 쓰여서 변수가 통째로 빠졌고,
  티어표 실버 줄의 색 띠·라벨(그리고 /models의 실버 구분선)이 투명해졌다. `tierVar()`를 테마 원본 토큰
  `var(--c-*)`로 바꿨다. E2E에 "네 티어 모두 색 띠가 보인다(라이트·다크)"를 추가했다.
- 홈 설명 줄을 두 문장 사이에서 줄바꿈한다("…고르면 돼요." / "돈이 드는지…"). 폭에 맡기면 "돈이 / 드는지"처럼
  문장 중간에서 끊겼다.

## 23.21 도구 상세 "어디서 배우나요" — 공식 가이드·무료 한국어 강의 (2026-10-14)

**요청:** "해당 도구들을 잘 쓸 수 있게 하는 강의나, 이런 것도 연결해주면 더 좋겠다" → 범위는 "공식 + 한국어 무료 강의".

- **데이터**: `tool.learn` jsonb(마이그레이션 0007, 기본 `[]`). 내용은 `db/seed-tools-learn.ts`에 따로 둔다 —
  링크는 도구 설명보다 자주 바뀌어서 고칠 곳을 나눴다. 시드가 `learn`을 콘텐츠 해시에 넣으므로 링크가 바뀐
  도구만 `updated_at`이 오른다.
- **수록 기준** (2026-10-14, 링크마다 WebFetch로 열어 확인)
  - OFFICIAL: 만든 회사의 시작 가이드·도움말·아카데미. 한국어판이 있으면 한국어판.
  - COURSE: 알려진 플랫폼의 0원 한국어 강의(인프런). 유료·기간 지난 라이브는 제외.
  - VIDEO: 공식 채널 또는 규모 있는 채널의 최근 1년 영상만. 이번엔 유튜브 페이지를 열 수 없어(요청 제한) 0개.
  - 개인 블로그·SEO 글·제휴 링크·링크 줄임 주소는 넣지 않는다. 도구당 최대 3개, 한국어가 영어보다 앞.
- **결과**: 50개 중 47개 도구, 링크 91개(한국어 57 · 영어 34, 무료 강의 8). 비운 도구 3개:
  파파고·클로바노트(네이버 도움말을 열어 확인할 수 없었음), 슈퍼톤 플레이(공식 가이드가 다른 도메인으로 리다이렉트).
- **화면**: "어떻게 시작하나요" 바로 다음 섹션 "어디서 배우나요". 제목(새 탭 링크) 아래에 공식/무료 강의 배지,
  한국어/영어 배지, 만든 곳, 한 줄 설명. 영어 자료는 누르기 전에 영어라고 보인다. 링크가 없으면 섹션을 안 그린다.
- **안전**: `rel="noopener noreferrer nofollow"`, 조회 시 https가 아닌 주소는 버린다(`safeLearn`).
- **테스트**: 시드 무결성 6개(모든 도구에 키 존재, 3개 이하, 중복 없음, https·줄임 주소 금지, 필수 필드, 한국어 우선),
  E2E 2개(ChatGPT 링크가 시드와 같고 새 탭으로 열림, 파파고는 섹션 없음).
- **유지보수**: 인프런 "지금 무료"는 기간 한정일 수 있다. 분기마다 링크를 다시 열어 본다.

### 리서치 중 발견한 확인 필요 사항(미반영)
- 클로드 코드: 시드 가격은 "무료로 시작"인데, 공식 안내상 Claude Pro 이상 구독이 필요하다. 다음 데이터 점검 때 고친다.
- 클로바노트: "개인 유료 플랜 종료" 보도가 검색됐다(미확인). 가격 문구를 다시 확인한다.

## 23.22 처음 온 사람 기준 UX 점검과 정리 (2026-10-16)

**요청:** "사람들이 페이지에 들어왔을 때 바로 쓸 수 있는 UI/UX인지 점검하고, 한 번에 사용법을 알아볼 수 있도록 정리해."

### 점검 (데스크톱 1280×800, 휴대폰 390×844로 직접 써 봄)
| # | 상황 | 문제 | 조치 |
|---|---|---|---|
| 1 | 검색창에 하려는 일을 침 | "영상편집" 0개, "ppt" 2개(미리캔버스·캔바 누락). 검색이 이름·설명 글자만 봤다 | 하려는 일 키워드 검색(아래) |
| 2 | 검색 결과 0개 | "조건에 맞는 도구가 없어요" + 처음으로 버튼에서 끝남 | 예시 검색어 칩 6개 + "하려는 일 고르기로 돌아가기" |
| 3 | 목록의 가격·한국어 표시 | "무료로 시작"과 "체험만 무료"의 차이를 처음 보는 사람은 모른다 | 목록 위 "표시 보는 법" |
| 4 | 첫 화면 | 질문은 분명하지만, 고른 뒤 무엇을 얻는지(비교·써보기·배울 곳)가 안 보임 | 사용법 3단계 한 줄 |
| 5 | 휴대폰 목록 | 카드가 눌린다는 표시가 없어 글 상자로 보임 | 줄 오른쪽 › 표시 |
| 6 | 검색창 | placeholder "도구 검색" → 이름을 알아야 쓰는 칸으로 보임 | "도구 이름이나 하려는 일 (예: PPT, 번역)" |
| — | 도구 상세 | 첫 화면에 소개·가격·한국어·주의·써보러 가기, 이어서 시작법·배울 곳 — 문제 없음 | 유지 |

### 바꾼 것
- **하려는 일 검색** (`lib/search.ts`): 용도별 일상어 키워드(PPT·피피티·슬라이드 → 발표자료, 영상편집·쇼츠 → 영상,
  회의록·녹음 → 기록, 포트폴리오·홈페이지 → 웹사이트 …). 검색어가 키워드를 품거나(영상편집 ⊃ 영상),
  두 글자 이상이면서 키워드에 들어 있으면 그 용도로 본다. 이름 검색 결과와 합친다.
  정렬은 이름·별칭이 직접 맞은 도구 → 그 일이 본업인 도구 → 나머지. 결과 위에 "하려는 일 [발표자료]에 맞는 도구도
  함께 보여드려요"를 적어, 이름에 ppt가 없는 도구가 왜 나왔는지 알린다. 탭 숫자도 같은 조건으로 센다.
- **사용법 3단계** (`components/site/HowToSteps.tsx`): ① 고르기 → ② 비교하기 → ③ 써보고 배우기.
  넓은 화면은 긴 설명, 휴대폰은 짧은 말로 한 줄에 들어간다(12칸이 여전히 한 화면).
- **표시 보는 법** (`components/tool/LabelGuide.tsx`): `<details>`, 열면 목록 위에 떠서 열린다(목록이 들썩이지 않게).
  가격 4종·한국어 5종의 뜻과 "한국"·"대학생 혜택" 배지 설명. 라벨 글자는 `lib/labels.ts`에서 가져온다.
- **빈 검색 결과 안내**, **휴대폰 줄 › 표시**, **검색창 placeholder**.

### 테스트
- `tests/search.test.ts` 13개: 실제 검색어 → 용도, 도구 이름·빈 검색어는 용도로 안 감, 한 글자·흔한 말 과잉 매칭 없음.
- E2E 4개: ppt 검색에 발표자료 도구 5개 이상·본업 먼저, 빈 결과 예시 칩 → 결과, 사용법 3단계, 표시 보는 법 열기.

## 23.23 보완점 수리와 점검 스크립트 `npm run doctor` (2026-10-16)

**요청:** "지금 나온 취약점들? 보완점들 파악해서 수정하는 스크립트줘"

### 바로 고친 것
- **lock 파일**: `hyparquet`이 package.json에만 있어 `npm ci`가 실패했다. `npm install`로 다시 맞췄다.
- **배포 의존성 취약점 high 3·moderate 1 → 0**:
  - `npm audit fix`로 sharp(librsvg CVE)·source-map-js를 올렸다.
  - Next 15가 자체로 묶어 둔 postcss 8.4.31(XSS·소스맵 경로 탐색)은 `overrides.postcss = ^8.5.28`로 올렸다.
    `--force`가 제안한 Next 16 메이저 업그레이드는 하지 않는다. 빌드·테스트 전부 통과를 확인했다.
  - 남은 건 개발 도구 쪽(eslint-config-next의 braces, drizzle-kit의 esbuild)뿐이다. 배포 번들에 들어가지 않고,
    고치려면 메이저 다운그레이드가 필요해 그대로 둔다.
- **클로드 코드 가격 정정**: FREEMIUM → PAID. 공식 빠른 시작의 요구 조건이 "Claude 구독(Pro, Max, Team 또는
  Enterprise), Claude Console 계정 …"이다. caution에 "무료 플랜으로는 쓸 수 없어요"를 넣었다.
- 클로바노트는 확인해 보니 시드가 이미 맞았다("개인용 유료 상품 자체가 없어요").

### `scripts/doctor.ts`
- `npm run doctor`는 점검만, `npm run doctor:fix`는 안전한 수리까지 한다. FAIL이 있으면 종료 코드 1(CI에 붙일 수 있음).

| 점검 | --fix |
|---|---|
| lock 파일 동기화 | `npm install --package-lock-only` |
| 배포 의존성 취약점(high·critical) | `npm audit fix`(`--force` 없이) |
| env 파일이 git에 올라갔는지, 필수 키(DATABASE_URL·AUTH_SECRET) | 알림만 |
| 커밋된 파일 속 비밀값(API 키·토큰·개인 키·원격 DB 비밀번호) | 알림만, **값은 출력하지 않음** |
| "배우는 곳" 링크 생존(동시 6개, 12초 제한, 429·403은 정상 취급) | 알림만 |
| 시드·검색 규칙 테스트 | 알림만 |

- 링크가 절반 넘게 실패하면 개별 목록 대신 "네트워크·프록시 문제"로 알린다. 클라우드 작업 환경에서는 외부
  사이트 접속이 막혀 이렇게 나왔고, 일반 PC에서 돌리면 실제 링크 상태가 나온다.
- 검증: tsc·ESLint, vitest 135, Playwright 81 전부 통과, `npm run build` 성공.

## 23.24 개발자 섹션(/dev) — 하네스·스킬·MCP·설정 가이드 (2026-10-16)

### 왜
- 같은 모델이라도 **어떤 하네스(실행 환경)에서, 어떤 스킬·MCP를 붙여, 어떻게 설정하느냐**에 따라 코딩 결과가 달라진다.
  모델 순위(/tiers 코딩 탭)만으로는 개발자가 실제로 고르는 것을 다 못 보여준다.
- 홈은 "AI를 처음 고르는 사람"용이라 섞지 않고 `/dev`로 분리했다. 헤더 "개발자" 링크와 홈 맨 아래 링크로 들어온다.

### 구성
| 경로 | 내용 | 데이터 |
|---|---|---|
| `/dev` | 네 갈래 소개 카드, 공통 표준(AGENTS.md·Agent Skills), 처음 시작 순서 | `lib/dev/harnesses.ts` STANDARDS |
| `/dev/harness` | 하네스 12개 기능 지원 표(AGENTS.md·스킬·MCP·훅·서브에이전트·플랜·헤드리스) + 카드(무료 여부·설치·규칙 파일·주의·문서) | `lib/dev/harnesses.ts` |
| `/dev/skills` | 인기 스킬 13개(공식/커뮤니티 배지, 인기 수치, 설치 명령, 쓸 수 있는 곳, 주의) | `lib/dev/skills.ts` |
| `/dev/mcp` | "붙이기 전 세 가지" 보안 안내 + MCP 서버 14개(전송 방식·인증·설치·보안 주의) + 공식 레지스트리 | `lib/dev/mcp.ts` |
| `/dev/guide` | 규칙 파일 → 스킬 → MCP → 훅 → 서브에이전트 → 권한, 예시 파일, 11개 체크리스트, 2026년 변경점 | `lib/dev/guide.ts` |

- 데이터는 DB가 아니라 코드에 둔다. 몇십 개뿐이고, 바뀔 때마다 사람이 공식 문서를 다시 확인해야 해서 리뷰 가능한 diff가 낫다.
- 모든 페이지에 확인 날짜(`DEV_CHECKED_AT`)를 적는다. 확인 못 한 기능은 "없음"이 아니라 "확인 못 함"으로 둔다.
- 하네스에서 뺀 것: Aider(2026-02 이후 릴리스 없음), Amp(스킬·MCP·가격 문서 확인 불가).
  Gemini CLI는 2026-06-18부터 Antigravity CLI로 대체돼 Antigravity CLI로 싣는다.
- 공식 레퍼런스 Postgres MCP는 보관 처리돼 커뮤니티 서버(Postgres MCP Pro, restricted 모드)를 싣는다.

### 컴포넌트
- `components/dev/CodeBlock.tsx`(클라이언트): 복사 버튼, 클립보드 실패 시 "복사 안 됨", 결과를 aria-live로 알림.
- `components/dev/DevNav.tsx`: 다섯 탭, 현재 페이지 `aria-current="page"`, 모바일은 가로 스크롤.
- `components/dev/DevBits.tsx`: 제목·확인 날짜, 배지, 바깥 링크(`noopener noreferrer nofollow`), 주의 상자.

### 보안
- 예시 파일의 키·토큰은 전부 `${VAR}` 자리표시자. 진짜 키처럼 생긴 문자열이 섞이면 단위 테스트가 실패한다.
- 스킬·MCP 항목은 주의사항(스크립트 실행 권한, 읽기 전용 모드, 프롬프트 인젝션)을 필수 필드로 둔다.

### 고친 것(구현 중 발견)
- 모바일에서 하네스 표 칸 안의 sr-only(절대 위치) 글자가 스크롤 상자를 빠져나가 페이지가 가로로 밀렸다 → 스크롤 상자에 `relative`.
- 긴 설치 명령이 flex·grid 카드를 늘렸다 → 코드 블록·카드에 `min-w-0`.
- 지원 기호 ◐가 한글 웹폰트에 없어 대체 글꼴로 작게 찍혔다 → CSS 도형(점·고리·막대)으로 교체.

### 검증
- `tests/dev-data.test.ts` 8개: slug 중복·형식, https 링크, 지원 칸 누락, 설치·주의 필수, 비밀값 패턴, 가이드 앵커, SKILL.md 예시 규격.
- `tests/e2e/dev.spec.ts` 8개: 헤더 진입, 탭 이동·현재 표시, 표 행 수, 카드 수·복사 버튼, 실제 클립보드 복사, 가이드 앵커,
  바깥 링크 rel, 모바일 375px 가로 넘침 없음.
- tsc·ESLint(기존 경고 2개 외 0), vitest 143, Playwright 89 통과(기존 스크롤 테스트 1개는 전체 실행 때만 간헐 실패, 단독 통과), `next build` 성공.

---

# 24. 도구 목록 기본 정렬 — 많이 쓰는 순 (2026-11-13)

## 24.1 왜

지금까지 목록 순서는 **용도 순 → 국산 먼저 → 이름 순**이었다. 후기가 없던 시절에
"매번 같은 순서"를 보장하려고 잡은 임시 기준이라, 순서 자체에는 뜻이 없었다.
영상 섹션 맨 위가 브루이고 캡컷이 그 아래인 이유를 물으면 "가나다 순이라서"다.

처음 온 사람은 이름을 들어 본 도구부터 찾는다. 그게 위에 있어야 "여기 있네" 하고
다음 도구로 넘어간다. 그래서 기본 정렬을 **많이 쓰는 순**으로 바꾼다.

## 24.2 무엇으로 재는가 — 검토한 세 가지

| 안 | 기준 | 판정 |
|---|---|---|
| A. 외부 사용량 | 공개된 국내 이용자 수·세계 순위 | **채택** |
| B. Tiera 내부 사용량 | 상세 조회 수, "시작하기" 클릭 수 | 보류 — 지금 트래픽으로는 클릭 몇 번에 순서가 뒤집힌다. "많이 쓰는 순"이라는 말이 거짓이 된다 |
| C. A로 시작해 B로 교체 | | 구조만 열어 둠 — 컬럼 하나(`popularity_rank`)라 나중에 채우는 쪽만 바꾸면 된다 |

## 24.3 출처와 줄 세우는 규칙

| 구분 | 출처 | 지표 | 시점 |
|---|---|---|---|
| 국내 | 와이즈앱·리테일 | 한국인 스마트폰 사용자의 앱 월간 사용자 수(추정, 안드로이드+iOS) | 2026-10 (젠스파크만 2026-09) |
| 세계 | a16z Top 100 Gen AI Consumer Apps 7판 | 웹 Top 50(Similarweb 방문) · 모바일 Top 50(Sensor Tower 사용자) | 2026-08 |

규칙은 세 줄이다.

1. **국내 수치가 있는 도구끼리는 국내 이용자 수 순.** 한국 사용자가 읽는 사이트다.
2. **국내 수치가 없는 도구는 세계 순위로 자리를 잡는다.** 웹·모바일 중 더 높은 쪽을
   쓴다 — 캡컷은 웹 22위지만 모바일 2위이고, 휴대폰 편집 앱이라 모바일이 실제에 가깝다.
   국내 수치가 있는 도구의 세계 순위가 두 줄을 잇는 눈금이 된다
   (캔바는 세계 4위라 세계 3위인 Claude 바로 다음).
3. **어디에서도 수치를 못 찾은 도구는 순위를 매기지 않는다.** `null`로 두고 뒤에 놓는다.
   "확인 못 한 값은 지어내지 않는다"(10절, seed-tools-data.ts 규칙 1)와 같은 원칙이다.

### 순위가 매겨진 22개

| # | 도구 | 국내 앱 이용자 | 세계(웹 / 모바일) |
|---|---|---|---|
| 1 | ChatGPT | 2,551만 | 1 / 1 |
| 2 | Gemini | 914만 | 2 / 3 |
| 3 | 캡컷 | – | 22 / 2 |
| 4 | Claude | 500만 | 3 / 12 |
| 5 | 캔바 | – | 4 / 4 |
| 6 | 노션 AI | – | 7 / 28 |
| 7 | 퍼플렉시티 | 134만 | 12 / 25 |
| 8 | 제미나이 노트북 | 73만 | 9 / 35 |
| 9 | 구글 AI 스튜디오 | – | 11 / – |
| 10 | 러버블 | – | 14 / – |
| 11 | 수노 | – | 19 / 47 |
| 12 | 일레븐랩스 | – | 25 / – |
| 13 | Higgsfield | – | 28 / – |
| 14 | 감마 | – | 34 / – |
| 15 | 파파고 | – | – / 36 |
| 16 | 뤼튼 | 37만 | – |
| 17 | 젠스파크 | 32만(9월) | 50 / – |
| 18 | 마누스 | 30만 | 38 / – |
| 19 | Antigravity | – | 44 / – |
| 20 | Base44 | – | 46 / – |
| 21 | 리플릿 | – | 48 / – |
| 22 | 클링 | – | 49 / – |

나머지 28개는 순위가 없다. 순위 없는 도구끼리는 예전 순서(후기 점수 → 용도 순 →
국산 먼저 → 이름 순)를 그대로 쓴다.

## 24.4 구현

| 항목 | 파일 | 비고 |
|---|---|---|
| 컬럼 | `db/schema.ts`, `db/migrations/0008_*.sql` | `tool.popularity_rank integer`(nullable). `ADD COLUMN IF NOT EXISTS`로 재실행에 안전(19.2) |
| 근거 데이터 | `db/seed-tools-popularity.ts` | **배열 순서가 곧 순위.** 도구마다 국내 수치·세계 순위를 같이 적는다. DB가 아니라 코드에 두는 이유는 23.24와 같다 — 사람이 출처를 다시 확인해야 하는 값이라 리뷰 가능한 diff가 낫다 |
| 시드 | `db/seed-tools.ts` | upsert에 포함. **content_hash에는 넣지 않는다** — 순서가 바뀌었다고 `updated_at`(sitemap lastmod)이 올라가면 안 된다. 목록에서 빠진 도구는 null로 되돌린다 |
| 정렬 | `lib/queries.ts` `getTools` | 아래 순서 |
| 화면 안내 | `app/(home)/page.tsx` `SortNote` | 목록 머리에 "많이 쓰는 순" 한마디, `/about#tool-order`로 연결. 검색 중에는 숨긴다(검색은 이름 일치가 먼저라 그 말이 틀린다) |
| 설명 | `app/about/page.tsx` | 출처·규칙·한계. 숫자와 링크는 근거 데이터 파일에서 가져온다 |

정렬 순서(`ORDER BY`):

```
1. 검색어 일치 순위          (검색 중일 때만)
2. 그 용도가 본업인 도구 먼저   (용도 탭일 때만)
3. popularity_rank ASC NULLS LAST   ← 새로 들어간 줄
4. 티어를 띄울 만큼 후기가 쌓인 것, 점수 높은 순
5. 용도 순 → 국산 먼저 → 이름 순
```

- **2번이 3번보다 앞이어야 한다.** 캔바는 순위가 높아서, 뒤집으면 웹사이트 탭 맨 위로
  다시 올라온다(2026-10-05에 고친 문제, 23.13).
- **후기 점수를 3번 뒤로 내렸다.** 예전에는 후기 3개가 쌓인 도구가 무조건 맨 위였다.
  그대로 두면 후기 3개짜리 도구가 ChatGPT 위에 앉는다. 점수로 줄 세우는 건 후기가
  충분히 쌓인 뒤 "평가 좋은 순" 정렬을 따로 만들 때 할 일이다.
- **화면에 "N위"를 적지 않는다.** 단위가 다른 두 조사를 이어 붙인 순서라, 숫자를
  붙이면 하나의 순위표처럼 보인다. 순위 사이트로 읽히지 않게 하려는 방향(23.1)과도 맞다.
- 홈 첫 화면은 용도별 섹션이라(23.15) 눈에 보이는 변화는 **섹션 안의 순서**다.
  영상은 캡컷이, 발표자료는 캔바가, 기록은 노션이 맨 위로 온다.

## 24.5 알려진 한계

- **국내 조사는 휴대폰 앱만 센다.** PC 웹으로만 쓰는 사람은 빠진다. Claude·퍼플렉시티처럼
  PC 비중이 큰 도구는 실제보다 적게 잡혔을 수 있다.
- **국산 도구의 국내 수치를 못 찾았다.** 와이즈앱의 "생성형 AI 앱" 조사는 대화형 AI만
  다뤄서 파파고·클로바노트·미리캔버스·브루·네이버 AI탭이 없다. 파파고는 세계 모바일
  36위로만 자리를 잡아 15번째인데, 한국에서는 이보다 훨씬 위일 가능성이 높다.
  네이버 발표 수치는 2023년 것(월 1,000만 돌파)이 마지막이라 쓰지 않았다.
  **국내 수치를 구하면 `kr`을 채워 올린다.**
- **젠스파크만 9월 수치다.** 10월 발표에서 수치를 확인하지 못했다.
- **a16z는 제품 단위로 센다.** "Notion"은 노션 전체이지 노션 AI만이 아니다.
  구글 플로우는 "Google Labs"(18위)에 섞여 있어 따로 떼어 낼 수 없어서 순위를 매기지 않았다.
  클로드 코드·깃허브 코파일럿도 같은 이유로 비워 두었다.
- **갱신은 사람이 한다.** 와이즈앱은 매달, a16z는 반년마다 발표한다. 분기에 한 번
  `db/seed-tools-popularity.ts`를 고치면 된다. 규칙을 어긴 순서는 단위 테스트가 잡는다.

## 24.6 검증

- `tests/seed-tools.test.ts` 7개 추가: 시드에 없는 slug·중복, 근거 없는 항목, 수치 범위,
  국내 수치 내림차순(규칙 1), 세계 순위 오름차순(규칙 2), 순위 연속, 출처 링크.
- `tests/e2e/tools.spec.ts` 3개 추가: 용도 탭에서 많이 쓰는 순, 안내 문구와 `/about` 연결,
  검색 중에는 안내 숨김. 기존 "본업 먼저" 테스트는 그대로 통과해야 한다.

---

# 25. 로컬 모델 — 내 그래픽카드로 뭘 돌릴 수 있나 (2026-11-24)

Ollama·LM Studio·Hermes Agent로 **내 컴퓨터에서 무료로** AI를 돌리려는 사람을 위한 화면.
그래픽카드를 고르면 돌아가는 모델, 그 모델의 티어, 실행 명령이 한 화면에 나온다.
기획 원문은 프로젝트 문서 `spec-24-local-models.md` (여기서는 24가 이미 도구 정렬이라 25로 붙인다).

## 25.1 결정

| 항목 | 결정 | 이유 |
|---|---|---|
| 위치 | 일반인 쪽 `/local` + 헤더 "내 PC로" | "공짜로 내 컴퓨터에서"는 개발자만 찾는 주제가 아니다 |
| 기본 축 | 그래픽카드. 단 **VRAM 등급** 단위 | v1은 메모리만 계산하므로 VRAM이 같으면 결과가 같다. 카드별 페이지는 중복 문서가 된다(17.3) |
| v1 범위 | 메모리 적합 계산만. 속도(tok/s) 없음 | 근거 없는 숫자를 내지 않는다. 실측(LocalScore 등)은 v2 |
| 똑똑함 | 새로 수집하지 않고 AA 벤치마크 종합 점수를 slug로 재사용 | 우리 DB에 없는 모델은 "티어 정보 없음" — 지어내지 않는다 |
| 데이터 위치 | **DB가 아니라 코드**(`lib/local/data.ts`) | 손으로 고른 수십 줄이고 계산은 순수 함수다. DB에 두면 시드 배포 공백(23.10)이 그대로 생겨 그날 `/local`이 빈 화면이 된다 |
| 수록 범위 | 미국·중국·한국 개발사 | 13절 #7 원칙 유지 (Mistral 제외) |

## 25.2 계산 (`lib/local/vram.ts`)

```
필요 메모리 = Ollama 파일 크기 + KV 캐시 + 0.8GB(실행 오버헤드)
KV 캐시    = Σ(레이어 묶음) 2 × 레이어 × KV헤드 × 헤드차원 × min(컨텍스트, 윈도우) × 2바이트
쓸 수 있는 양 = 카드 GiB × 1.0737 × 0.9   (맥: × 0.7)
```

- **레이어 묶음으로 계산한다.** Gemma는 6층 중 1층만 전체 어텐션(나머지 1024토큰 윈도우),
  gpt-oss는 128토큰 윈도우와 번갈아, Qwen3.5는 4층 중 1층만 KV를 쓴다(나머지 선형 어텐션).
  전부 같은 식으로 계산하면 64K에서 Gemma 3 12B의 KV가 4배 넘게 부풀려진다 — 단위 테스트로 막았다.
- **MoE는 전체 파일 크기로.** 30B-A3B를 3B급으로 보면 "8GB에 들어간다"는 거짓말이 된다.
- **단위**: Ollama는 10⁹바이트 GB, 카드 표기는 실제로 GiB다. 그대로 비교하면 카드를 7% 작게 본다.
- **판정 4가지**: 쾌적(fit) / 느림(offload, RAM 입력 시에만) / 어려움(no) / 컨텍스트 부족(short).
  RAM을 모르면 offload를 내지 않는다 — 넘길 곳을 모르는데 "돌아가요"라고 하면 추측이다.
  모델 최대 컨텍스트보다 긴 쓰임새는 메모리와 상관없이 short (qwen3:8b는 40K라 에이전트 64K 불가).
- 쓸 수 있는 양의 95%를 넘으면 쾌적이어도 "빠듯해요"를 붙인다.

쓰임새: 대화 8K / 긴 문서 32K / 에이전트 64K (Hermes Agent 권장치).

## 25.3 데이터 (`lib/local/data.ts`, 조사일 2026-11-24)

- 모델 22개: Qwen3(4·8·14·32·30B-A3B), Qwen3.5(4·9·27·35B-A3B), Gemma 3(4·12·27), Gemma 4(12·26B-A4B·31),
  gpt-oss(20·120), Llama 3.1 8B, Hermes 3 8B, EXAONE 3.5(2.4·7.8·32).
- 파일 크기는 Ollama 태그 페이지, 구조 값은 HuggingFace `config.json`에서 옮겼다. 항목마다 `sources`.
- 기본 태그가 플랫폼마다 다른 파일을 받는 모델(qwen3.5·gemma4는 맥에서 MLX)은 **q4_K_M 태그를 명시**했다.
  화면의 크기와 사용자가 받는 파일이 같은 것이어야 한다.
- 그래픽카드 43종(NVIDIA RTX 20~50·GTX 일부, AMD RX 6000~9000). 같은 이름에 용량이 둘이면 따로 적는다.
- 등급: 6/8/12/16/24/32GB 이상, Mac 16/24/32/48/64GB 이상. 경계 카드(10·11·20GB)는 아래 등급에 넣고 실제 용량을 옆에 적는다.

## 25.4 화면

| 경로 | 내용 |
|---|---|
| `/local` | 카드 이름·용량 검색(숫자만 쳐도 등급으로), 등급 카드(“대화: N B급까지”), 확인하는 법, 처음이라면 |
| `/local/[class]` | 쓰임새 탭, 시스템 RAM 입력, 판정별 그룹, `ollama run` 복사, **한 단계 위 등급에서 새로 되는 모델** |
| `/models/[slug]` | "내 컴퓨터로 돌리려면" — 쓰임새별 필요 메모리와 최소 등급 |
| `/about#local` | 계산식과 상수(코드에서 직접 읽음) |

- 쓰임새·RAM은 **링크와 GET 폼**이다. 클라이언트 상태가 없어서 URL 하나로 재현되고 JS 없이도 된다.
- canonical은 등급 페이지. `?gpu=`는 강조 표시일 뿐이고 `?use=`·`?ram=`은 같은 문서의 보기 전환이다.
- sitemap에 `/local`과 등급 11개를 올린다. 정적 내용이라 DB 장애와 무관하게 항상 올라간다.
- 티어 조회는 DB를 동적 import + 3초 상한. 실패하면 티어 없이 계산 결과만 보여준다.

## 25.5 검증

- 단위 테스트 `tests/local-vram.test.ts` 24개 — KV 윈도우, MoE, 단위 변환, RAM 미입력, 맥, 경계 등급, 데이터 무결성
- E2E `tests/e2e/local.spec.ts` 8개 — 카드 검색 → 등급 이동·강조, 용량 검색, 판정 그룹, 컨텍스트 부족, RAM 반영, canonical, 404, sitemap
- 전체: tsc / ESLint / vitest 174 / Playwright 100 통과. `tools.spec`의 31·230·343·492는 dev 서버에서
  간헐적으로 실패했다가 재실행하면 통과한다(첫 렌더 전에 개수를 세는 등 타이밍 문제로 보인다).
  홈 하단 링크 한 줄 외에는 이 테스트들이 보는 영역을 건드리지 않았다. 따로 손볼 것.

## 25.6 남은 것

- **실측 대조(L2)**: `ollama ps`가 보고하는 실제 메모리와 대표 모델 5개를 비교해 오버헤드 상수를 보정. 본인 PC(RTX 3060 Ti)에서 해야 한다
- 도구 시드에 Ollama·LM Studio·Hermes Agent 추가 — `tool_purpose`에 `LOCAL` 값 추가(마이그레이션) 필요. 지금은 `/local`에서 공식 사이트로만 연결한다
- 더 새 오픈 모델(Qwen3.6·3.8 27B, EXAONE 4.x)의 Ollama 태그·구조 확인 후 추가
- v2: LocalScore 등 실측 속도를 등급 페이지 안 카드별 행으로

---

# 26. 지금 누가 제일 많이 쓰이나 — 사용량 대시보드 (2026-11-24)

"ChatGPT, Gemini, Claude 중 누가 이기나"는 SNS 설전의 단골인데, 끝나지 않는 이유는
대개 **서로 다른 잣대**를 들고 싸우기 때문이다. `/usage`는 잣대 세 개를 나란히 놓고
"잣대마다 1등이 다르다"를 보여준다. 기획 원문은 프로젝트 문서 `spec-26-usage-dashboard.md`.

## 26.1 잣대

| 잣대 | 출처 | 단위 | 수집 |
|---|---|---|---|
| A 국내 앱 사용자 | 와이즈앱·리테일 — `db/seed-tools-popularity.ts` 값을 그대로 가져온다 | 만 명 | 수동(코드) |
| B 세계 웹 방문 | Similarweb 월간 공개 수치 — 인용 보도에서 옮김(`secondHand`) | % | 수동(코드, `lib/usage/monthly.ts`) |
| C 개발자 API | OpenRouter `rankings-daily` (CC BY 4.0) | 토큰 % | 자동(크론) |

원칙: **잣대끼리 합치지 않는다**(종합 순위 없음, 24장과 같은 이유). 숫자마다 기준 시점과 출처.
승패 말투 대신 "이 잣대에서는 1등".

## 26.2 C — OpenRouter

- `GET /api/v1/datasets/rankings-daily` — OpenRouter API 키 필요. 날마다 상위 50개 모델 + `other` 합계.
- `lib/data-sources/openrouter.ts`: 파싱(모양이 다르면 던진다) → 개발사 단위 일별 합계로 접기.
- `usage_daily(source, date, author, tokens, fetched_at)` — 점유율이 아니라 **원래 토큰 수**를 쌓는다.
  점유율은 기간을 어떻게 자르느냐에 달려 있어 화면이 계산한다. `fetched_at`에는 응답의 `meta.as_of`.
- 크론 `/api/cron/usage` 매일 00:40 KST. 최근 15일을 받아 한 트랜잭션으로 upsert. 실패하면 아무것도 안 쓴다.
  `CRON_SECRET` 미설정 503 / 불일치 401, `OPENROUTER_API_KEY` 없으면 503.
- 점유율(`lib/usage/share.ts`): 최근 7일, 직전 7일 대비 %p. **7일이 다 차지 않으면 내지 않는다.**
  분모에 `other`를 넣고(빼면 상위 몫이 부풀려진다) 순위에서는 뺀다.
  표에 없는 개발사는 "기타"에 묻지 않고 이름 그대로 — 새로 치고 올라온 회사가 이 화면의 핵심 정보다.
- 출처 표기: "Source: OpenRouter (openrouter.ai/rankings), as of <as_of>. Licensed under CC BY 4.0."
- 한계 문구 상시 노출: OpenRouter를 거친 요청만, 성능 순위 아님.

## 26.3 화면

- `/usage`: 잣대별 1등 → 3강 비교(잣대마다 따로 축) → B 추이 선 그래프 → C 상위 8 → 잣대 설명·출처.
- 추이 그래프: 확인된 달에만 점, 점 사이는 점선("그 사이 값은 모른다"). x축은 달 사이 실제 간격.
  호버 툴팁 + 표 보기. 3강 색은 dataviz 기본 팔레트 1~3번을 검증기로 확인했다(라이트 아쿠아는
  바탕 대비 2.8:1이라 직접 라벨·표 보기와 함께만 쓴다). 색은 브랜드를 따라가고 순위를 따라가지 않는다.
- DB가 없어도 A·B로 뜨고 C만 "불러오지 못했어요". ISR 1시간.
- 진입: 헤더 "사용량", 홈 하단 링크, 도구 상세 "얼마나 많이 쓰나요"(코드 데이터만, DB 호출 추가 없음).

## 26.4 확인한 것

- 7개 사이트 점유율을 더하면 99% 남짓이다. 처음엔 "7곳 안에서의 비율"로 적었다가 테스트가 잡았다 —
  Similarweb 분모는 생성형 AI 웹 전체이고 나머지는 목록 밖 사이트 몫이다. 문구와 테스트를 고쳤다.
- 단위 테스트 15개(`tests/usage.test.ts`), E2E 6개(`tests/e2e/usage.spec.ts`).
  전체: tsc / ESLint(기존 경고 2) / vitest 189 / Playwright 106 통과.

## 26.5 남은 것 (사람이 해야 하는 부분)

1. **OpenRouter API 키 발급 → Vercel `OPENROUTER_API_KEY`(Sensitive) 등록.** 없으면 C 칸이 비어 있다.
2. 배포 후 크론을 한 번 수동 호출해 15일치를 채운다(7일이 차야 C가 뜬다).
3. Vercel 요금제의 크론 개수 제한 확인 — 이번에 3번째 크론을 추가했다.
4. Similarweb 원 게시물(X) 링크 확보 시 `secondHand` 해제. 매달 10일 전후 새 수치 추가.
5. v2: "잣대별 1등" OG 이미지, Tiera 자체 투표(4번째 잣대).

## 26.6 Preview 빌드 실패 수정 (2026-11-24)

PR #2의 Preview 배포가 실패해서 원인을 찾았다. **이번 기능과 무관하게 Preview 빌드는 원래 항상 실패하고 있었다.**
운영 DB 주소는 Production 환경에만 두는데(맞는 설정이다), `db/index.ts`는 주소가 없으면 import 시점에
던졌다(19.3에 적어 둔 그대로). 그래서 `next build`의 page data 수집 단계에서 쿼리를 하지 않는
라우트(`/_not-found` 등)까지 같이 죽었다. 같은 조건으로 PR 전 main을 빌드해도 똑같이 실패했다.

고친 방법: 주소가 없으면 던지지 않고 **"쿼리하면 실패하는 진짜 Pool"**을 돌려준다.
진짜 Pool 인스턴스라 drizzle이 생성 시점에 읽는 값이 전부 정상이고(19.3에서 가짜 객체로
우회하다 깨진 지점), `query`·`connect`만 거부된 Promise를 돌려주므로 접속 시도도 없다.
실패는 쿼리 시점에 나와 각 호출부의 try/catch와 에러 경계가 받는다.
프로덕션에서 주소가 빠지는 사고는 여전히 `db/migrate-deploy.ts`가 빌드에서 막는다(19.2).

같이 고친 것: `/usage` 개발자 API 칸이 "아직 7일치가 안 모였다"(첫 배포 직후)와
"못 불러왔다"(DB 오류)를 같은 문구로 보여주고 있었다. 첫 배포 직후 실제로 "불러오지 못했어요"가 떠서
고장처럼 보였다. 전자는 "데이터를 모으는 중이에요"로 나눴다.

---

# 27. 도구 자동 태깅 — LLM이 붙인 태그를 사람이 적은 정답으로 채점 (2026-12-12)

## 27.1 왜

도구 카드의 속성(용도, 무료 여부, 한국어 지원, 플랫폼, 학생 무료)은 지금 전부 사람이
공식 사이트를 열어 보고 적는다(db/seed-tools-data.ts 작성 규칙). 50개까지는 손으로 되지만
도구가 늘면 이 일이 병목이 된다.

그래서 "LLM에게 맡기면 얼마나 맞는가"를 **숫자로** 먼저 잰다. 이미 사람이 확인한 50개가
그대로 정답지다. 정확도가 충분한 속성만 자동 태깅 초안으로 쓰고, 낮은 속성은 계속 사람이 본다.
어느 쪽인지 감으로 정하지 않으려고 이 장을 만든다.

## 27.2 범위

- v1은 **평가만** 한다. 모델이 붙인 태그를 DB에 쓰지 않는다. 운영 DB에 확인 안 된 값을
  넣지 않는다는 원칙(더미 리뷰 2,879건을 걷어낸 것과 같은 이유)을 그대로 지킨다.
- 평가는 개발자가 로컬에서 CLI로 돌린다. 결과 JSON을 커밋하면 `/dev/tagging`이 그린다.
- 운영 서버에서 Gemini를 부르지 않는다. API 키는 로컬 `.env.local`에만 둔다.

## 27.3 입력과 출력

- 입력(`TagInput`): slug, name, maker, siteUrl **만**. summary·priceNote·koreanNote처럼
  정답이 비치는 필드는 절대 넣지 않는다. 넣으면 채점이 아니라 베끼기다.
- 모델: Gemini API. 기본 `gemini-flash-latest`, `GEMINI_MODEL`로 바꾼다.
- 도구: Google 검색 grounding(`google_search`)을 기본으로 켠다. `--no-search`로 끄면
  모델이 아는 것만으로 답한다. 둘의 정확도 차이가 "검색이 얼마나 도움이 되나"의 답이다.
- 출력: JSON 한 덩어리. enum 밖의 값, 빠진 필드는 파싱 실패로 기록한다(조용히 고치지 않는다).
- 모르면 `koreanLevel: "UNKNOWN"`을 내도 된다고 프롬프트에 적는다. 채점에서는 틀림으로 세지만
  `abstained`로 따로 센다. 지어낸 오답과 모른다는 답은 다른 실패다.

## 27.4 채점

| 속성 | 종류 | 지표 | 비고 |
|---|---|---|---|
| purpose | 단일 | 정확도 + 혼동행렬 | 11개 용도 |
| alsoFor | 다중 | 완전일치율, micro P/R/F1 | 빈 집합끼리는 일치 |
| pricingKind | 단일 | 정확도 + 혼동행렬 | FREEMIUM vs TRIAL 혼동이 핵심 위험 |
| koreanLevel | 단일 | 정확도 + 혼동행렬 + abstained | **정답이 UNKNOWN인 도구는 분모에서 뺀다** |
| platforms | 다중 | 완전일치율, micro P/R/F1 | |
| studentFree | 단일(불리언) | 정확도 | 정답 true가 10개뿐이라 정확도만 보면 속는다 — 혼동행렬을 같이 본다 |

- 실패한 도구(파싱 실패, API 오류)는 모든 속성의 분모에서 빠지고 `failed`에 남는다.
  화면에 "50개 중 N개 채점"(도구 수는 report.total에서 읽는다)을 항상 같이 쓴다.
- 비율은 0~1 실수로 저장하고 화면에서만 %로 바꾼다.

## 27.5 파일

| 파일 | 내용 |
|---|---|
| `lib/tagging/types.ts` | 공용 타입 계약 (먼저 만든다) |
| `lib/tagging/ground-truth.ts` | SEED_TOOLS → `TagInput[]`, 정답 `ToolTags` 맵 |
| `lib/tagging/prompt.ts` | 프롬프트 생성 (순수 함수) |
| `lib/tagging/parse.ts` | 모델 응답 텍스트 → `TagPrediction` (zod 검증, 코드펜스 허용) |
| `lib/tagging/score.ts` | 정답 + 예측 → `FieldScore[]`, `ToolMismatch[]` |
| `lib/tagging/report.ts` | 위를 묶어 `TaggingReport` 생성 |
| `lib/tagging/gemini.ts` | Gemini REST 호출. 타임아웃, 429/5xx 재시도(지수 백오프), 키는 헤더로만 |
| `lib/tagging/run.ts` | 캐시 경로(`cachePath`, 모델 이름 정리), 동시 실행 풀(`runPool`) |
| `lib/tagging/load-report.ts` | 화면이 리포트 JSON을 읽는다. `TAGGING_REPORT_PATH`로 경로를 바꿀 수 있다(e2e 픽스처용) |
| `app/dev/tagging/verdict.ts` | "초안으로 써도 됨" 기준 80% 상수와 판정 |
| `scripts/tag-eval.ts` | CLI. `--limit N`, `--only a,b`, `--concurrency N`(기본 2), `--no-search`, `--model` |
| `data/tagging-report.json` | 최신 결과(커밋 대상). 없으면 화면이 "아직 돌리지 않음"을 보여준다 |
| `app/dev/tagging/page.tsx` | 결과 화면 |
| `tests/tagging-*.test.ts`, `tests/e2e/tagging.spec.ts` | 테스트 |

- 원시 응답은 `.cache/tagging/<model>/<search|nosearch>/<slug>.json`에 캐시한다(gitignore).
  같은 설정, 같은 프롬프트(해시로 확인)로 다시 돌리면 API를 부르지 않는다. `--fresh`로 무시한다.
- 키가 없으면 CLI는 호출 전에 한 줄 안내를 찍고 종료 코드 1로 끝난다.

## 27.6 화면 `/dev/tagging`

- 맨 위: 모델, 검색 사용 여부, 실행 시각, "50개 중 N개 채점"(도구 수는 report.total에서 읽는다).
- 속성별 점수 표: 단일은 정확도(+ koreanLevel은 "모른다고 답함 N"), 다중은 완전일치율과 F1.
  정확도 80% 이상이면 "초안으로 써도 됨", 미만이면 "사람이 확인" 표시. 기준은 상수 하나로 둔다.
- 혼동행렬: purpose, pricingKind, koreanLevel. 대각선 밖 칸만 강조.
- 틀린 것 표: 도구, 속성, 정답, 모델 답.
- 리포트 파일이 없으면 실행 방법(`npm run tag:eval`) 안내만 보인다.
- 개발자 탭(DevNav)에 "자동 태깅"을 추가한다.

## 27.7 작업 분할 (병렬)

서로 다른 파일만 건드리도록 나눴다. 공용 계약은 types.ts 하나다.

| Task | 담당 파일 | 의존 |
|---|---|---|
| A. 채점 코어 | ground-truth, prompt, parse, score, report + 단위 테스트 | types.ts |
| B. 실행기 | gemini.ts, scripts/tag-eval.ts, package.json 스크립트, .env.example, .gitignore | types.ts, A의 함수 이름(27.5) |
| C. 화면 | app/dev/tagging, DevNav 탭, 샘플 리포트 픽스처, e2e | types.ts |

A·B·C를 동시에 돌리고, 끝나면 스펙 준수 리뷰와 보안·유지보수 리뷰를 동시에 돌린다.

## 27.8 검증

- 단위: 채점 지표를 손으로 계산한 작은 예제와 대조, 파싱 실패 케이스(enum 밖, 필드 누락, 코드펜스).
- 실행기: fetch를 가짜로 바꿔 재시도·타임아웃·캐시 동작 확인. 실제 API는 부르지 않는다.
- 화면: 픽스처 리포트로 e2e. 리포트 없을 때 안내 문구.
- 최종: 로컬에서 실제 키로 `npm run tag:eval` → 화면 확인은 사람이 한다.

## 27.9 QA에서 고친 것 (2026-12-12)

리뷰 에이전트 두 개(스펙 준수 / 보안·유지보수)를 동시에 돌려 나온 지적 중 반영한 것.

- 타임아웃이 응답 헤더까지만 걸려 있었다. 본문이 멈추면 작업자 하나가 영원히 묶인다 → 본문을 다 읽을 때까지 타이머 유지
- 캐시 경로 계산이 try 밖이라 slug 하나가 이상하면 전체 실행이 멈췄다 → try 안으로
- 모델이 라벨을 하나도 안 내면 F1이 "—"(채점 안 됨)로 나왔다 → 0으로
- prompt.ts를 고쳐도 예전 캐시 답을 그대로 채점했다 → 캐시에 프롬프트 해시를 남기고 다르면 다시 부름
- 캐시 저장 실패가 도구 실패로 기록됐다 → 경고만
- `models/` 접두어가 붙은 모델 이름이 URL에서 404가 났다 → 접두어 제거
- `Retry-After: 0`이면 바로 다시 쳤다 → 백오프보다 짧게 쉬지 않음
- 리포트 기본 경로, 빈 집합 표기 "(없음)"이 두 군데씩 적혀 있었다 → 상수 하나로
- 리포트 없을 때 화면에 e2e가 없었다 → tests/e2e/tagging-empty.spec.ts

---

# 28. 사이트 공지 띠 — 첫 공지는 "모두의 AI" (2026-12-15)

## 28.1 왜

정부 무료 AI '모두의 AI'(과기정통부 주최, NIPA 주관)가 2026-12-15 오전 10시에 나왔다.
SKT 에이닷올, 카카오 톡톡박사, KT 이음큐브 세 서비스다. 앱을 안 깔아도 전화, 문자, 카카오톡으로 쓴다.
Tiera가 노리는 사람("AI를 잘 모르는 사람")에게 가장 쓸모 있는 소식인데, 도구 카드로 넣기엔
무료 범위와 이용 조건이 아직 출시 첫날이라 확인이 덜 됐다(시드 원칙: 확인 안 된 숫자는 카드에 박지 않는다).
그래서 카드보다 먼저 공지 띠로 알린다.

## 28.2 범위

- 모든 페이지 헤더 바로 아래 한 줄 띠. 공지는 한 번에 하나만.
- 닫기(X)를 누르면 그 공지는 그 브라우저에서 다시 안 뜬다. 다음 공지는 id가 달라서 다시 뜬다.
- 끝나는 날이 지나면 저절로 사라진다. 지금 공지는 출시일부터 한 달, 2027-01-15 23:59(KST)까지.
- 링크는 공식 누리집 ai4all.go.kr(.go.kr, 하단에 과기정통부, NIPA 표기)로만. 블로그 정리 글로 보내지 않는다.
- 세 서비스를 도구 카드로 넣는 건 이번 범위가 아니다. 무료 범위, 통신사 조건을 실제로 써 보고 확인한 뒤 따로 한다.

## 28.3 데이터

`lib/notice.ts`에 공지를 코드로 둔다. DB 테이블은 만들지 않는다 — 공지는 몇 달에 한 번이고,
바꿀 때 리뷰를 거치는 편이 낫다.

| 필드 | 설명 |
|---|---|
| `id` | 닫기 기록 키. 문구를 고쳐도 같은 공지면 그대로 둔다 |
| `text` | 띠에 보이는 한 문장 |
| `linkLabel`, `href` | 자세히 보기. 바깥 링크는 새 탭 + `noopener noreferrer` |
| `endsAt` | ISO 문자열(KST 오프셋 포함) |

## 28.4 깜빡임 없이 숨기기

닫은 사람에게 띠가 한 번 보였다 사라지면 안 된다. 테마와 같은 방식으로,
띠 바로 앞의 인라인 스크립트가 첫 페인트 전에 localStorage와 현재 시각을 보고
`<html data-notice-hidden>`을 붙인다. CSS가 그 속성이 있으면 띠를 숨긴다.

레이아웃은 빌드 때 미리 그려지므로 서버에서 날짜를 거르는 것만으로는 부족하다(1월에 빌드한
페이지가 2월에도 띠를 낸다). 그래서 끝나는 날 검사도 브라우저에서 한 번 더 한다.

## 28.5 작업 분할

1. `lib/notice.ts` — 공지 데이터, `isNoticeActive(notice, now)`, 저장 키
2. `components/site/NoticeBar.tsx`(서버) + `NoticeDismiss.tsx`(클라이언트 닫기 버튼)
3. `app/layout.tsx`에 헤더 아래로 붙이기, `globals.css`에 숨김 규칙
4. 테스트 — vitest(기간 판정), Playwright(보임, 닫기, 새로고침 후에도 닫힘)

## 28.6 검증

- `npm run typecheck`, `npm run lint`, `npm test`
- e2e `tests/e2e/notice.spec.ts`

---

# 29. 공지 여러 개 — 새 모델, 새 도구가 나오면 한 달씩 (2026-12-15)

## 29.1 왜

28장의 공지 띠는 공지를 하나만 받는다. 그런데 앞으로는 GPT, Claude, Gemini 새 모델이나
새 AI 도구가 나올 때마다 한 달씩 걸기로 했다. 세 회사만 따져도 한 달에 몇 개씩 나오니
공지가 겹친다. 하나만 받는 구조로는 새 공지를 넣으려면 아직 기간이 남은 공지를 지워야 한다.

새 모델 공지 초안을 Artificial Analysis 수집에서 자동으로 만드는 일은 30장에서 따로 한다.
이 장은 공지를 여러 개 받는 틀만 만든다.

## 29.2 규칙

- 공지는 `NOTICES` 목록에 쌓는다. 끝난 공지는 지우지 않아도 된다. 기간이 지나면 저절로 빠진다.
- 공지마다 `startsAt`이 필수이고 `endsAt`은 선택이다. `endsAt`이 없으면 **시작부터 30일**까지 띄운다.
- 띠에는 기간 안의 공지 중 **가장 최근에 시작한 것 하나**만 크게 보인다.
  나머지는 그 아래 "지난 소식 N개"로 접어 둔다(최대 4개). 띠가 여러 줄로 쌓이면 본문을 가린다.
- 닫기(X)는 띠 전체를 닫는다. 기록 키는 **맨 위 공지의 id**다.
  그래서 새 공지가 들어와 맨 위가 바뀌면 띠가 다시 뜬다. 닫은 공지가 지난 소식 안에서 다시 보이는 건 괜찮다고 봤다.
- 시작 전인 공지는 HTML에 넣지 않는다. 페이지가 5분마다 다시 그려지므로(`revalidate = 300`)
  시작 시각에서 몇 분 안에 나타난다.

## 29.3 깜빡임 없이 숨기기 (28.4 확장)

빌드된 HTML이 오래 살아 있을 수 있어서 기간 검사는 브라우저에서도 한다.

- 맨 위 공지를 닫았거나 그 기간이 지났으면 `<html data-notice-hidden>` → 띠 전체를 숨긴다.
- 지난 소식 중 기간이 지난 것은 `<html data-notice-expired="id1 id2">`에 넣고,
  공지별 CSS 규칙(`html[data-notice-expired~="id"] [data-notice-item="id"]`)으로 숨긴다.
  React가 그린 요소의 속성을 스크립트로 직접 바꾸면 하이드레이션 불일치가 나기 때문에,
  바꾸는 건 `suppressHydrationWarning`이 걸린 `<html>` 속성뿐이다.
- 규칙에 들어가는 id는 `^[a-z0-9-]{1,64}$`만 통과하므로 CSS나 스크립트로 빠져나갈 수 없다(28장 QA).

## 29.4 공지 작성 원칙

- 새 모델 공지의 링크는 개발사 공식 발표 글로 건다. 정리 블로그, 언론 기사는 걸지 않는다.
- id는 `<회사>-<모델>-<yyyy-mm>` 꼴. 예: `openai-gpt-6-2027-01`.
- 문장은 "무엇이 나왔고, 어디서 바로 써 볼 수 있는지" 한 문장. 벤치마크 숫자는 넣지 않는다.

## 29.5 작업 분할

1. `lib/notice.ts` — `NOTICES`, `noticeEnd()`, `activeNotices()`, 스크립트와 CSS 생성
2. `components/site/NoticeBar.tsx` — 맨 위 공지 + 지난 소식 접기(`<details>`, JS 없이)
3. 테스트 — vitest(30일 기본값, 정렬, 시작 전과 끝난 것 제외, 스크립트, CSS 규칙), e2e(지난 소식 펼치기)

## 29.6 검증

- `npm run typecheck`, `npm run lint`, `npm test`
- e2e `tests/e2e/notice.spec.ts`, `tests/e2e/theme.spec.ts`(하이드레이션 경고 검사)
