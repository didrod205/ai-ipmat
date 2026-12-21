# AI 입맛 궁합: 내 입맛은 어느 AI와 닮았을까

ChatGPT나 네이버 AI에게 "맛집, 앱, 영화 추천해 줘"라고 자주 묻는 사람이, 추천을 묻기 전에 AI 6곳 가운데 어느 AI가 내 취향과 가장 비슷한 답을 내는지 1분 만에 알아보는 웹앱입니다.

- **지금은**: AI마다 추천이 다르다는 걸 알아도, 어느 AI가 내 취향과 맞는지는 같은 질문을 여러 AI에 직접 넣어 보고 감으로 정합니다.
- **이 앱으로**: 좋아하는 브랜드를 10개 분야에서 하나씩 고르면, GenRank.com이 AI 6곳에 매주 같은 질문을 해서 센 숫자(지난 4주)와 맞춰 나와 가장 닮은 AI와 가장 안 맞는 AI를 보여 줍니다. 분야마다 각 AI가 내가 고른 곳을 몇 번 꼽았는지 원래 숫자도 함께 봅니다.
- **다시 여는 이유**: GenRank.com 측정은 매주 일요일에 새로 나옵니다. 고른 내용은 이 브라우저(localStorage)에만 저장되어, 새 측정이 나온 뒤 다시 열면 첫 화면에 '같은 고름으로 이번 주 궁합 재측정' 버튼이 뜨고 결과에 지난 측정 대비 AI별 궁합 점수 변화가 나옵니다. 친구에게 받은 링크로 친구 결과와 비교할 수도 있습니다.

> 지금 상태(2026-12-21): **시험 데이터**로 동작합니다. 분야 이름과 키만 실제이고 브랜드 이름과 숫자는 임의값이며, 화면 맨 위와 결과 카드에 '시험 데이터'가 표시됩니다. API 키를 받은 뒤 `data/snapshot.json`을 만들면 실제 측정값으로 바뀝니다.

출처: GenRank.com (https://www.genrank.com/ko-kr). 이 결과는 AI가 답에서 자주 꼽았다는 사실만 보여 주며, 품질이나 판매 순위가 아니고 GenRank.com의 추천이나 보증도 아닙니다.

## 쓰는 순서
1. 시작하기를 누릅니다(로그인 없음).
2. 분야마다 보기 8개 중 가장 좋아하거나 자주 고르는 곳을 누릅니다. 모르면 '잘 몰라요'.
3. 결과: 나와 가장 닮은 AI, 6곳 궁합 점수, 분야별 근거 숫자, 닮은 AI가 많이 인용한 사이트.
4. '결과 카드 저장하기'로 이미지를 받거나(휴대폰은 공유 창), '친구와 비교 링크 복사'로 친구에게 보냅니다. 친구가 링크를 열고 해 보면 둘의 결과와 같은 브랜드를 고른 분야 수가 나옵니다.

## GenRank.com API 활용
| 화면 | API v2 경로 | 쓰는 필드 |
|---|---|---|
| 궁합 점수, 분야별 근거 숫자 | `/categories/{key}/matrix` | surfaces, rows[].cells[].mentions, trials, window |
| 보기 8개, 이번 순위와 지난 순위 | `/categories/{key}/rankings` | rankings[].rank, previous_rank, week_start, previous_week |
| 닮은 AI가 많이 인용한 곳 | `/categories/{key}/citations` | domains[].by_model[].responses |
| 측정 주 | `/runs` | 최근 completed 주 |

계산(정해진 규칙, `js/score.js`): 분야마다 AI별로 "상위 8개 브랜드가 나온 횟수 합" 가운데 내가 고른 브랜드의 몫을 구하고, 같은 분야에서 몫이 가장 큰 AI를 1로 둔 비율을 답한 분야들에 걸쳐 평균 내 100점으로 바꿉니다.

## 데이터와 키
- API에는 CORS가 없고 키는 서버에만 두어야 해서, 측정이 끝난 주에 한 번 `scripts/build-snapshot.mjs`가 응답을 받아 `data/snapshot.json`으로 저장하고 화면은 이 파일만 읽습니다(분야 10개면 31건, 기본 한도 하루 100건 안).
- 실행: `GENRANK_API_KEY=... node scripts/build-snapshot.mjs` (키는 환경변수로만, 저장소에 넣지 않음, `.gitignore`에 `.env`)
- 데이터 계층은 `js/data.js` 한 곳입니다. `snapshot.json`이 있으면 실데이터, 없으면 `sample.json`(시험 데이터) 순서로 읽습니다.
- 빈 결과(3개 분야 미만 선택), 데이터 못 읽음, 느린 응답(8초 시간 제한)일 때 화면이 알려 줍니다.

## 로컬 실행
`python3 -m http.server 8771` 후 http://127.0.0.1:8771/ (빌드 도구 없음, 정적 파일)

## AI 사용과 제3자 자료
- 기획, 코드, 글, 영상은 Claude(Anthropic의 AI 에이전트)가 만들었고 참가자 양경찬이 승인했습니다. 참가자가 직접 코딩하지 않았습니다.
- 글꼴: Pretendard (SIL Open Font License 1.1, https://github.com/orioncactus/pretendard)
- 데이터: GenRank.com API v2, 이용약관 3조(출처 표시, 왜곡 금지, 지수 재배포 금지)를 따릅니다.

GenRank.com 개발, 영상 공모전 2027 개발 트랙 출품용.
