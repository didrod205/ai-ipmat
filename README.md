# AI 입맛 궁합: 내 입맛은 어느 AI와 닮았을까

ChatGPT나 네이버 AI에게 "맛집, 앱, 영화 추천해 줘"라고 자주 묻는 사람이, 추천을 묻기 전에 AI 6곳 가운데 어느 AI가 내 취향과 가장 비슷한 답을 내는지 1분 만에 알아보는 웹앱입니다.

- **지금은**: AI마다 추천이 다르다는 걸 알아도, 어느 AI가 내 취향과 맞는지는 같은 질문을 여러 AI에 직접 넣어 보고 감으로 정합니다.
- **이 앱으로**: 좋아하는 브랜드를 10개 분야에서 하나씩 고르면, GenRank.com이 AI 6곳에 매주 같은 질문을 해서 센 숫자(지난 4주)와 맞춰 나와 가장 닮은 AI와 가장 안 맞는 AI를 보여 줍니다. 분야마다 각 AI가 내가 고른 곳을 몇 번 꼽았는지 원래 숫자도 함께 봅니다.
- **다시 여는 이유**: GenRank.com 측정은 매주 일요일에 새로 나옵니다. 고른 내용은 이 브라우저(localStorage)에만 저장되어, 새 측정이 나온 뒤 다시 열면 첫 화면에 '같은 고름으로 이번 주 궁합 재측정' 버튼이 뜨고 결과에 지난 측정 대비 AI별 궁합 점수 변화가 나옵니다. 친구에게 받은 링크로 친구 결과와 비교할 수도 있습니다.

- **배포 주소**: https://didrod205.github.io/ai-ipmat/ (로그인 없음)
- **시연 영상**: https://www.youtube.com/watch?v=CgfOFzaCPPM (2분 4초, 배포판 실제 조작 화면, 음성 없음)
- **데이터**: GenRank.com API v2 한국어 지수, 측정 주 2026-12-20(방법론 7.2), AI별 숫자는 2026-11-29부터 4주 합계. 화면과 결과 카드에 측정 주와 "출처: GenRank.com"을 적고, 분야와 브랜드 이름은 해당 GenRank.com 페이지로 링크합니다.

## 화면

배포판(https://didrod205.github.io/ai-ipmat/)을 휴대폰 폭 390px로 실제로 조작해 찍은 화면입니다(2026-12-21, 측정 주 2026-12-20). 같은 흐름을 시연 영상(https://www.youtube.com/watch?v=CgfOFzaCPPM)에서도 볼 수 있습니다.

| 1 시작 | 2 문항 | 3 결과 |
|---|---|---|
| <img src="docs/shots/1_start.png" width="240" alt="시작 화면"> | <img src="docs/shots/2_question.png" width="240" alt="문항 화면"> | <img src="docs/shots/3_result.png" width="240" alt="결과 화면"> |

| 4 인용 사이트와 분야별 근거 | 5 친구와 비교 | 6 결과 카드(1080x1350) |
|---|---|---|
| <img src="docs/shots/4_evidence.png" width="240" alt="근거 화면"> | <img src="docs/shots/5_friend_compare.png" width="240" alt="친구 비교"> | <img src="docs/shots/6_card.png" width="240" alt="결과 카드"> |

## 숫자 대조 (화면 숫자 = 같은 주 API 응답)

`scripts/verify-snapshot.mjs`가 분야마다 `/categories/{key}/matrix`를 다시 불러 data/snapshot.json의 순위와 AI별 언급 수를 한 칸씩 비교하고 결과를 `data/verify.json`에 남깁니다. 화면 하단에도 대조 날짜와 결과가 나옵니다.

- 2026-12-21 대조: 측정 주 2026-12-20(창 2026-11-29~2026-12-20), 분야 10개, 브랜드 80곳, AI별 숫자 480칸, 다른 곳 0 (`data/verify.json`)
- 예: 첫 화면의 지니뮤직(음악 스트리밍 앱) Claude 19번, ChatGPT 0번 = API matrix 응답의 anthropic/claude-haiku-5.5 mentions 19, openai/gpt-6-luna mentions 0. 결과 근거의 농심 신라면 네이버 AI탭 8번 = serpapi/naver-ai-mode mentions 8, 이번 순위 1위, 지난 순위 2위 = rankings 응답의 rank 1, previous_rank 2.

출처: GenRank.com (https://www.genrank.com/ko-kr). 이 결과는 AI가 답에서 자주 꼽았다는 사실만 보여 주며, 품질이나 판매 순위가 아니고 GenRank.com의 추천이나 보증도 아닙니다.

## 쓰는 순서
1. 시작하기를 누릅니다(로그인 없음).
2. 분야마다 보기 8개 중 가장 좋아하거나 자주 고르는 곳을 누릅니다. 모르면 '잘 몰라요'.
3. 결과: 나와 가장 닮은 AI, 6곳 궁합 점수, 그 AI의 경향(다른 AI 평균보다 몇 배 자주 꼽은 브랜드, 데이터로 계산), 분야별 근거 숫자, 닮은 AI가 많이 인용한 사이트.
4. '결과 카드 저장하기'로 이미지를 받거나(휴대폰은 공유 창), '친구와 비교 링크 복사'로 친구에게 보냅니다. 친구가 링크를 열고 해 보면 둘의 결과와 같은 브랜드를 고른 분야 수가 나옵니다.

## GenRank.com API 활용
| 화면 | API v2 경로 | 쓰는 필드 |
|---|---|---|
| 궁합 점수, 분야별 근거 숫자 | `/categories/{key}/matrix` | surfaces, rows[].cells[].mentions, trials, window |
| 보기 8개, 이번 순위와 지난 순위 | `/categories/{key}/rankings` | rankings[].rank, previous_rank, week_start, previous_week |
| 닮은 AI가 많이 인용한 곳 | `/categories/{key}/citations` | domains[].by_model[].responses |
| 측정 주 | `/runs` | 최근 completed 주 |

계산(정해진 규칙, `js/score.js`): 분야마다 AI별로 "상위 8개 브랜드가 나온 횟수 합" 가운데 내가 고른 브랜드의 몫을 구하고, 같은 분야에서 몫이 가장 큰 AI를 1로 둔 비율을 답한 분야들에 걸쳐 평균 내 100점으로 바꿉니다.

첫 화면의 '이번 측정에서 AI끼리 가장 크게 갈린 곳'은 스냅샷의 상위 브랜드 가운데 AI별 언급 수 차이가 가장 큰 브랜드를 고른 것입니다. 서비스 이름(ChatGPT, 네이버 AI 브리핑 등)은 GenRank.com 사이트 표기를 따르고, API가 주는 모델 이름은 데이터에 그대로 둡니다.

## 데이터와 키
- API에는 CORS가 없고 키는 서버에만 두어야 해서, 측정이 끝난 주에 한 번 `scripts/build-snapshot.mjs`가 응답을 받아 `data/snapshot.json`으로 저장하고 화면은 이 파일만 읽습니다(분야 10개면 31건, 기본 한도 하루 100건 안).
- 실행: `GENRANK_API_KEY=... node scripts/build-snapshot.mjs` (키는 환경변수로만, 저장소에 넣지 않음, `.gitignore`에 `.env`)
- 매주 자동 갱신: `.github/workflows/pages.yml`이 매주 월요일 12:00, 화요일 12:00(KST)에 저장소 비밀 변수 `GENRANK_API_KEY`로 스냅샷을 다시 받아, 바뀌었으면 커밋하고 GitHub Pages에 배포합니다. Actions 탭에서 수동 실행(workflow_dispatch)도 됩니다.
- 스냅샷에는 퀴즈에 필요한 최소 필드만 담습니다: 분야 10개마다 상위 8곳의 이름, 슬러그(링크용), 순위, 지난 순위, AI 6곳별 언급 수, AI별 많이 인용한 도메인 3개. 지수 전체를 옮기지 않습니다(GenRank.com 이용약관 3조).
- 데이터 계층은 `js/data.js` 한 곳입니다. `snapshot.json`이 있으면 실데이터, 없으면 `sample.json`(시험 데이터) 순서로 읽습니다.
- 빈 결과(3개 분야 미만 선택), 데이터 못 읽음, 느린 응답(8초 시간 제한)일 때 화면이 알려 줍니다.

## 로컬 실행
`python3 -m http.server 8771` 후 http://127.0.0.1:8771/ (빌드 도구 없음, 정적 파일)

## AI 사용과 제3자 자료
- 기획, 코드, 글, 영상은 Claude(Anthropic의 AI 에이전트)가 만들었고 참가자 양경찬이 승인했습니다. 참가자가 직접 코딩하지 않았습니다.
- 글꼴: Pretendard (SIL Open Font License 1.1, https://github.com/orioncactus/pretendard)
- 데이터: GenRank.com API v2, 이용약관 3조(출처 표시, 왜곡 금지, 지수 재배포 금지)를 따릅니다. 숫자는 API 응답 그대로이고, 궁합 점수와 경향 문장만 이 앱의 계산입니다.
- 라이선스: 코드는 MIT(LICENSE). 데이터는 GenRank.com 이용약관, 글꼴은 OFL을 따릅니다.
- AI 도구를 쓴 곳: 기획과 분야 선정, 코드 전체(HTML, CSS, JavaScript, 스냅샷 스크립트, 워크플로), 화면 글과 README, 시연 영상 대본과 편집은 Claude(에이전트)가 맡았습니다. 참가자 양경찬은 동의와 승인, GenRank.com 참가 등록을 했습니다.

GenRank.com 개발, 영상 공모전 2027 개발 트랙 출품작(참가 번호 0129).
