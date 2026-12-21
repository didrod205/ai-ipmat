// 데이터 계층: 화면은 이 파일이 돌려주는 객체만 쓴다.
// 실데이터: scripts/build-snapshot.mjs 가 GenRank.com API v2 응답을 data/snapshot.json 으로 저장한다(키는 빌드할 때 환경변수로만, 브라우저에는 없음).
// 시험 데이터: data/sample.json (같은 구조, 임의 숫자). snapshot.json 이 없으면 시험 데이터를 쓰고 화면에 '시험 데이터' 띠를 띄운다.

const SOURCES = ['data/snapshot.json', 'data/sample.json'];

async function fetchJson(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function validate(d) {
  if (!d || !Array.isArray(d.surfaces) || !Array.isArray(d.categories)) return false;
  return d.categories.some(c => Array.isArray(c.rows) && c.rows.length >= 2);
}

export async function loadIndex() {
  let lastErr = null;
  for (const url of SOURCES) {
    try {
      const d = await fetchJson(url, 8000);
      if (!validate(d)) throw new Error('형식이 맞지 않음');
      d.categories = d.categories.filter(c => Array.isArray(c.rows) && c.rows.length >= 2);
      d.meta = d.meta || {};
      d.meta.sample = !!d.meta.sample;
      d.meta.loadedFrom = url;
      d.surfaces.forEach(s => { s.model = s.name; s.name = displayName(s.model_id, s.name); });
      return d;
    } catch (e) {
      lastErr = e;
      if (url.endsWith('snapshot.json') && /HTTP 404/.test(String(e))) continue;
      if (url.endsWith('snapshot.json')) continue;
    }
  }
  throw lastErr || new Error('데이터를 읽지 못함');
}

// GenRank.com 카테고리 페이지 주소(출처 링크용)
export function categoryUrl(key) {
  return 'https://www.genrank.com/ko-kr/c/' + encodeURIComponent(key);
}

// GenRank.com 사이트가 쓰는 서비스 이름으로 보여 준다(모델 이름은 s.model 에 남김).
const NAMES = [
  [/^openai\//, 'ChatGPT'], [/^anthropic\//, 'Claude'], [/gemini/, 'Gemini'],
  [/naver-ai-overview|naver-ai-briefing/, '네이버 AI 브리핑'], [/naver-ai-mode|naver-ai-tab/, '네이버 AI탭'], [/google-ai-overview/, '구글 AI 개요']
];
export function displayName(id, fallback) {
  for (const [re, n] of NAMES) if (re.test(id)) return n;
  return fallback;
}

export function entityUrl(slug) {
  return 'https://www.genrank.com/ko-kr/e/' + encodeURIComponent(slug);
}
