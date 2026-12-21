// GenRank.com API v2 에서 필요한 응답만 받아 data/snapshot.json 으로 저장한다.
// 쓰는 법: GENRANK_API_KEY=grk_... node scripts/build-snapshot.mjs
// 키는 환경변수로만 받는다. 저장소, 화면, 로그에 키를 남기지 않는다.
// 호출 수: runs 1 + 분야마다 rankings, matrix, citations 3 = 분야 10개면 31건(기본 한도 하루 100건 안).
// 이용약관 3조(지수 재배포 금지)에 맞게 퀴즈에 필요한 최소 필드만 담는다: 분야마다 상위 8곳의 이름, 순위, 지난 순위, AI별 언급 수, AI별 많이 인용한 도메인 3개.
// 순위는 일주일에 한 번 바뀌므로 일요일 측정이 끝난 뒤(/runs 가 completed) 한 번만 돌리면 된다.

import { writeFile, readFile } from 'node:fs/promises';

const KEY = process.env.GENRANK_API_KEY;
if (!KEY) { console.error('GENRANK_API_KEY 환경변수가 없습니다.'); process.exit(1); }
const BASE = 'https://www.genrank.com/api/v2';
const ROWS = 8;

const config = JSON.parse(await readFile(new URL('../data/categories.json', import.meta.url), 'utf8'));

const sleep = ms => new Promise(r => setTimeout(r, ms));
let calls = 0;
async function get(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    calls++;
    const res = await fetch(BASE + path, { headers: { Authorization: 'Bearer ' + KEY } });
    if (res.status === 429 || res.status === 503) {
      const wait = Number(res.headers.get('retry-after') || 10);
      if (wait > 120) throw new Error(path + ' 한도 초과, ' + wait + '초 뒤 다시');
      await sleep(wait * 1000); continue;
    }
    const body = await res.json();
    if (!res.ok) throw new Error(path + ' ' + res.status + ' ' + (body.code || ''));
    return body;
  }
  throw new Error(path + ' 재시도 실패');
}

const runs = await get('/runs?language=ko&scope=national&weeks=4');
const done = runs.runs.filter(r => r.status === 'completed').sort((a, b) => b.week_start.localeCompare(a.week_start))[0];
if (!done) throw new Error('완료된 측정 주가 없습니다');
const week = done.week_start;

let surfaces = null, windowInfo = null, previousWeek = null, methodology = null;
const categories = [];
for (const c of config.categories) {
  await sleep(2500); // 분당 한도(기본 10건) 안에 머물도록
  try {
    const rk = await get(`/categories/${encodeURIComponent(c.key)}/rankings?language=ko&week=${week}&limit=${ROWS}`);
    const mx = await get(`/categories/${encodeURIComponent(c.key)}/matrix?language=ko&limit=${ROWS}`);
    const ct = await get(`/categories/${encodeURIComponent(c.key)}/citations?language=ko&limit=15&urls=0`);
    surfaces = surfaces || mx.surfaces.map(s => ({ model_id: s.model_id, name: s.name }));
    windowInfo = windowInfo || mx.window;
    previousWeek = previousWeek || rk.previous_week;
    methodology = methodology || rk.methodology_version;
    const prev = new Map(rk.rankings.map(r => [r.id, r]));
    const rows = mx.rows.filter(r => r.rank != null).slice(0, ROWS).map(r => ({
      id: r.id, slug: r.slug, name: r.name, rank: r.rank,
      previous_rank: prev.has(r.id) ? prev.get(r.id).previous_rank : null,
      week_rank: prev.has(r.id) ? prev.get(r.id).rank : null,
      cells: r.cells.map(x => ({ model_id: x.model_id, mentions: x.mentions }))
    }));
    const citations = surfaces.map(s => ({
      model_id: s.model_id,
      domains: (ct.domains || []).map(d => ({ domain: d.domain, responses: (d.by_model || []).find(b => b.model_id === s.model_id)?.responses || 0 }))
        .filter(d => d.responses > 0).sort((a, b) => b.responses - a.responses).slice(0, 3)
    }));
    categories.push({ key: c.key, name: mx.category.name_ko || c.name, rows, citations, citations_week: ct.week_start });
    console.log('ok', c.key, rows.length);
  } catch (e) {
    console.error('건너뜀', c.key, e.message);
  }
}

const out = {
  meta: { sample: false, source: 'GenRank.com', week_start: week, previous_week: previousWeek, window: windowInfo,
    methodology_version: methodology, generated_at: new Date().toISOString(), calls },
  surfaces, categories
};
const strip = o => JSON.stringify({ ...o, meta: { ...o.meta, generated_at: null, calls: null } });
let prevOut = null;
try { prevOut = JSON.parse(await readFile(new URL('../data/snapshot.json', import.meta.url), 'utf8')); } catch { }
if (prevOut && strip(prevOut) === strip(out)) { console.log('바뀐 데이터 없음, 파일 그대로 둠'); process.exit(0); }
if (!categories.length) { console.error('받은 분야가 없어 파일을 바꾸지 않음'); process.exit(1); }
await writeFile(new URL('../data/snapshot.json', import.meta.url), JSON.stringify(out));
console.log('저장 data/snapshot.json, 측정 주', week, '분야', categories.length, '호출', calls);
