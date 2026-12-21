// data/snapshot.json 의 숫자가 같은 측정 창의 GenRank.com API 응답과 같은지 대조한다.
// 쓰는 법: GENRANK_API_KEY=grk_... node scripts/verify-snapshot.mjs
// 분야마다 /matrix 를 한 번 다시 불러(10건) 상위 8곳의 순위와 AI별 언급 수를 셀 단위로 비교하고
// 결과를 data/verify.json 에 남긴다(키는 저장하지 않는다). 화면 하단에 이 결과가 표시된다.
import { writeFile, readFile } from 'node:fs/promises';
const KEY = process.env.GENRANK_API_KEY;
if (!KEY) { console.error('GENRANK_API_KEY 환경변수가 없습니다.'); process.exit(1); }
const BASE = 'https://www.genrank.com/api/v2';
const snap = JSON.parse(await readFile(new URL('../data/snapshot.json', import.meta.url), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let cells = 0, ranks = 0;
const mismatches = [];
for (const c of snap.categories) {
  await sleep(2500);
  const res = await fetch(`${BASE}/categories/${encodeURIComponent(c.key)}/matrix?language=ko&limit=8`, { headers: { Authorization: 'Bearer ' + KEY } });
  if (!res.ok) { mismatches.push({ category: c.key, error: res.status }); continue; }
  const mx = await res.json();
  if (mx.window && snap.meta.window && mx.window.to_week !== snap.meta.window.to_week) {
    mismatches.push({ category: c.key, error: 'window ' + mx.window.to_week + ' != ' + snap.meta.window.to_week }); continue;
  }
  const byId = new Map(mx.rows.map(r => [r.id, r]));
  for (const row of c.rows) {
    const api = byId.get(row.id);
    if (!api) { mismatches.push({ category: c.key, brand: row.name, error: 'API 응답에 없음' }); continue; }
    ranks++;
    if (api.rank !== row.rank) mismatches.push({ category: c.key, brand: row.name, field: 'rank', snapshot: row.rank, api: api.rank });
    for (const cell of row.cells) {
      cells++;
      const a = api.cells.find(x => x.model_id === cell.model_id);
      if (!a || a.mentions !== cell.mentions) mismatches.push({ category: c.key, brand: row.name, model: cell.model_id, snapshot: cell.mentions, api: a ? a.mentions : null });
    }
  }
}
const out = { checked_at: new Date().toISOString(), week_start: snap.meta.week_start, window: snap.meta.window, categories: snap.categories.length, brands: ranks, cells, mismatches: mismatches.length, details: mismatches.slice(0, 20) };
await writeFile(new URL('../data/verify.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`대조: 분야 ${out.categories}, 브랜드 ${ranks}, AI별 숫자 ${cells}칸, 다른 곳 ${mismatches.length}`);
if (mismatches.length) process.exit(2);
