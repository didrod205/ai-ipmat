import { loadIndex, categoryUrl, entityUrl } from './data.js?v=5';
import { compatibility, categoryShares, overlap, tendencies, biggestSplit } from './score.js?v=5';
import { drawCard } from './card.js?v=5';

const $app = document.getElementById('app');
const state = { data: null, step: 0, picks: {}, order: [], friend: null };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 받침에 따라 와/과, 가/이, 는/은 (영문 이름은 받침 없음으로 본다)
export const josa = (name, pair) => {
  const ch = String(name).trim().slice(-1); const code = ch.charCodeAt(0);
  const has = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 !== 0;
  const [a, b] = pair.split('/');
  if (pair === '로/으로' && has && (code - 0xAC00) % 28 === 8) return name + a;
  return name + (has ? b : a);
};

function seededShuffle(arr, seed) {
  const a = arr.slice();
  let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 링크에 결과 싣기: w=측정 주, p=분야마다 rows 안 위치(0~7, x=건너뜀), t=1위 AI 위치
function encodeShare(result) {
  const d = state.data;
  const p = d.categories.map(c => { const i = c.rows.findIndex(r => r.id === state.picks[c.key]); return i < 0 ? 'x' : i.toString(36); }).join('');
  const t = d.surfaces.findIndex(s => s.model_id === result.ranking[0].model_id);
  return `${location.origin}${location.pathname}#w=${d.meta.week_start}&p=${p}&t=${t}`;
}
function decodeShare() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('p')) return null;
  const d = state.data;
  const sameWeek = h.get('w') === d.meta.week_start;
  const picks = {};
  if (sameWeek) {
    [...h.get('p')].forEach((ch, i) => { const c = d.categories[i]; if (c && ch !== 'x') { const r = c.rows[parseInt(ch, 36)]; if (r) picks[c.key] = r.id; } });
  }
  const top = d.surfaces[Number(h.get('t'))];
  return { picks, sameWeek, topName: top ? top.name : null };
}

// 재방문: 고른 내용과 결과를 측정 주별로 이 브라우저(localStorage)에만 저장
const STORE = 'ipmat.history.v1';
function loadHistory() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } }
function saveResult(res) {
  try {
    const w = state.data.meta.week_start;
    const h = loadHistory().filter(x => x.week !== w);
    h.push({ week: w, picks: state.picks, ranking: res.ranking.map(r => ({ name: r.name, model_id: r.model_id, score: r.score })), savedAt: new Date().toISOString() });
    h.sort((a, b) => a.week.localeCompare(b.week));
    localStorage.setItem(STORE, JSON.stringify(h.slice(-12)));
  } catch { }
}
const sortRank = e => (e && e.ranking.sort((a, b) => b.score - a.score), e);
function previousEntry() { const w = state.data.meta.week_start; return sortRank(loadHistory().filter(x => x.week < w).pop() || null); }
function thisWeekEntry() { const w = state.data.meta.week_start; return sortRank(loadHistory().find(x => x.week === w) || null); }
function nextWeek(w) { if (!w) return ''; const d = new Date(w + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); }
function usablePicks(picks) { const out = {}; for (const c of state.data.categories) { const id = picks?.[c.key]; if (id && c.rows.some(r => r.id === id)) out[c.key] = id; } return out; }

function banner() {
  const m = state.data.meta;
  return m.sample ? `<div class="sample">시험 데이터 화면입니다. 분야 이름만 실제이고 브랜드 이름과 숫자는 임의값입니다. API 키를 받으면 실제 GenRank.com 측정값으로 바뀝니다.</div>` : '';
}
function verifyLine(m) {
  const v = state.verify;
  if (!v || v.week_start !== m.week_start) return '';
  const day = (v.checked_at || '').slice(0, 10);
  return v.mismatches === 0
    ? `<p>숫자 대조: ${esc(day)}에 이 화면의 순위와 AI별 숫자 ${esc(String(v.cells))}칸을 같은 측정 창의 GenRank.com API 응답과 다시 대조해 모두 같았습니다(<a href="data/verify.json" target="_blank" rel="noopener">대조 기록</a>).</p>`
    : `<p>숫자 대조: ${esc(day)} 대조에서 API 응답과 다른 칸 ${esc(String(v.mismatches))}개가 있었습니다(<a href="data/verify.json" target="_blank" rel="noopener">대조 기록</a>).</p>`;
}
function footer() {
  const m = state.data.meta;
  return `<footer>
    <p>출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> (AI 6곳에 매주 같은 질문을 하고 답에 나온 브랜드를 센 지수). 측정 주 ${esc(m.week_start || '')}, AI별 숫자는 ${esc(m.window?.from_week || '')}부터 4주 합계.</p>
    <p>이 결과는 AI가 답에서 자주 꼽았다는 사실만 보여 줍니다. 품질이나 판매 순위가 아니고, GenRank.com의 추천이나 보증도 아닙니다.</p>
    ${verifyLine(m)}
    <p>기획, 코드, 글은 Claude(에이전트)가 만들었고 참가자 양경찬이 승인했습니다. <a href="#" data-act="about">계산 방법</a></p>
  </footer>`;
}

function renderStart() {
  const d = state.data, f = state.friend;
  const ai = d.surfaces.map(s => `<span class="chip">${esc(s.name)}</span>`).join('');
  $app.innerHTML = `${banner()}
  <main class="start">
    <p class="eyebrow">AI 입맛 궁합</p>
    <h1>내 입맛은<br>어느 AI와 닮았을까?</h1>
    <p class="lead">좋아하는 브랜드를 ${d.categories.length}개 분야에서 하나씩 고르면, AI 6곳이 지난 4주 동안 실제로 답에서 꼽은 횟수와 맞춰 나와 가장 닮은 AI를 찾아 드립니다. 다음에 추천을 물을 땐 그 AI에게.</p>
    <div class="chips">${ai}</div>
    ${splitBlock()}
    <ol class="catlist">${d.categories.map(c => `<li>${esc(c.name)}</li>`).join('')}</ol>
    ${revisitBlock()}
    ${f ? `<div class="friend">친구 결과가 도착했어요. 친구는 <b>${esc(f.topName || '?')}</b>${f.topName ? josa(f.topName,'와/과').slice(f.topName.length) : '와'} 가장 닮았어요.${f.sameWeek ? ' 나도 해 보고 몇 개가 같은지 비교해 보세요.' : ' (지난 측정 주 결과라 고른 브랜드 비교는 빠집니다.)'}</div>` : ''}
    <button class="primary" data-act="go">${f ? '나도 해 보고 비교하기' : '시작하기'}</button>
    <p class="meta">${d.categories.length}문항, 1분 안팎. 로그인 없음. 고른 내용은 이 브라우저 밖으로 보내지 않습니다.</p>
  </main>${footer()}`;
}

function splitBlock() {
  const b = biggestSplit(state.data); if (!b) return '';
  return `<div class="split"><p class="k">이번 측정에서 AI끼리 가장 크게 갈린 곳</p>
    <p class="v"><a href="${entityUrl(b.row.slug)}" target="_blank" rel="noopener">${esc(b.row.name)}</a> <small>${esc(b.cat.name)}</small></p>
    <div class="split-bars"><span><b>${b.hi.c.mentions}번</b>${esc(b.hi.s.name)}</span><span><b>${b.lo.c.mentions}번</b>${esc(b.lo.s.name)}</span></div>
    <p class="meta">${esc(state.data.meta.window?.from_week || '')}부터 4주 동안 이 브랜드를 답에서 꼽은 횟수. 같은 질문인데 AI마다 이렇게 다릅니다.</p></div>`;
}

function revisitBlock() {
  const prev = previousEntry(), cur = thisWeekEntry(), w = state.data.meta.week_start;
  if (cur) return `<div class="revisit"><p><b>이번 측정(${esc(w)}) 내 결과</b> ${esc(cur.ranking[0].name)} ${cur.ranking[0].score}점</p><button class="secondary" data-act="replay">내 결과 다시 보기</button><p class="meta">다음 측정 주는 ${esc(nextWeek(w))}(일)부터예요. 측정이 끝나면 같은 고름으로 궁합이 어떻게 바뀌었는지 볼 수 있어요.</p></div>`;
  if (prev) {
    const n = Object.keys(usablePicks(prev.picks)).length;
    return `<div class="revisit new"><p><b>새 측정이 나왔어요.</b> 지난번(${esc(prev.week)}) 내 결과는 ${esc(prev.ranking[0].name)} ${prev.ranking[0].score}점이었어요.</p>${n >= 3 ? `<button class="primary" data-act="remeasure">같은 고름으로 이번 주 궁합 재측정</button>` : '<p class="meta">이번 주 보기에 지난번 고른 곳이 3곳 미만이라 새로 골라야 해요.</p>'}</div>`;
  }
  return '';
}

function renderQuestion() {
  const d = state.data, i = state.step, cat = d.categories[i];
  const rows = seededShuffle(cat.rows, cat.key + d.meta.week_start);
  $app.innerHTML = `${banner()}
  <main class="q">
    <div class="progress"><div style="width:${(i / d.categories.length) * 100}%"></div></div>
    <p class="count">${i + 1} / ${d.categories.length}</p>
    <h2>${esc(cat.name)}</h2>
    <p class="ask">가장 좋아하거나 자주 고르는 곳 하나</p>
    <div class="grid">${rows.map(r => `<button class="opt" data-pick="${esc(r.id)}">${esc(r.name)}</button>`).join('')}</div>
    <div class="qnav">
      ${i > 0 ? '<button class="ghost" data-act="back">이전</button>' : '<span></span>'}
      <button class="ghost" data-act="skip">잘 몰라요</button>
    </div>
    <p class="meta">보기는 GenRank.com ${esc(cat.name)} 분야 상위 ${cat.rows.length}곳(${esc(d.meta.week_start)} 측정), 순서는 섞었습니다.</p>
  </main>`;
}

function tendLine(top) {
  const t = tendencies(state.data, top.model_id);
  if (!t.length) return '';
  return `<div class="tend"><p class="k">${esc(top.name)}의 경향 (이번 데이터로 계산)</p><p>다른 AI 평균보다 ${t.map(x => `<a href="${entityUrl(x.row.slug)}" target="_blank" rel="noopener">${esc(x.row.name)}</a>(${esc(x.cat.name)})${josa(x.row.name, '를/을').slice(x.row.name.length)} <b class="nw">${x.ratio.toFixed(1)}배</b> 자주 꼽음`).join(', ')}.</p></div>`;
}

function aiBar(r, i, top) {
  return `<li class="${i === 0 ? 'top' : ''}"><span class="nm">${esc(r.name)}</span><span class="bar"><i style="width:${Math.max(3, r.score)}%"></i></span><span class="sc">${r.score}</span></li>`;
}

function renderResult() {
  const d = state.data;
  const res = compatibility(d, state.picks);
  if (res.answered < 3) {
    $app.innerHTML = `${banner()}<main class="start"><h2>조금만 더 골라 주세요</h2><p class="lead">궁합을 내려면 3개 분야 이상 골라야 합니다. 지금 ${res.answered}개를 골랐어요.</p><button class="primary" data-act="restart">처음부터 다시</button></main>${footer()}`;
    return;
  }
  const top = res.ranking[0], low = res.ranking[res.ranking.length - 1];
  state.result = res;
  const prevE = previousEntry();
  saveResult(res);
  let change = '';
  if (prevE) {
    const rows = res.ranking.map(r => { const p = prevE.ranking.find(x => x.model_id === r.model_id || x.name === r.name); const dlt = p ? r.score - p.score : null; return `<li><span>${esc(r.name)}</span><span class="dl">${p ? p.score : '-'} → <b>${r.score}</b> ${dlt == null ? '' : dlt > 0 ? `<i class="up">+${dlt}</i>` : dlt < 0 ? `<i class="down">${dlt}</i>` : '<i>0</i>'}</span></li>`; }).join('');
    change = `<section class="change"><h3>지난 측정 대비 내 궁합 변화</h3><p class="lead small">${esc(prevE.week)} 측정 때는 ${esc(prevE.ranking[0].name)}, 이번 ${esc(state.data.meta.week_start)} 측정은 ${esc(top.name)}${prevE.ranking[0].name === top.name ? ' 그대로예요.' : josa(top.name, '로/으로').slice(top.name.length) + ' 바뀌었어요.'}</p><ul class="delta">${rows}</ul></section>`;
  }
  const topCit = new Map();
  for (const p of res.per) {
    const c = (p.cat.citations || []).find(x => x.model_id === top.model_id);
    (c?.domains || []).forEach(dm => topCit.set(dm.domain, (topCit.get(dm.domain) || 0) + dm.responses));
  }
  const cits = [...topCit.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const f = state.friend;
  let cmp = '';
  if (f) {
    const o = f.sameWeek ? overlap(state.picks, f.picks) : null;
    cmp = `<section class="cmp"><h3>친구와 비교</h3>
      <div class="vs"><div><small>나</small><b>${esc(top.name)}</b></div><div><small>친구</small><b>${esc(f.topName || '?')}</b></div></div>
      <p>${top.name === f.topName ? '둘 다 같은 AI와 닮았어요.' : '닮은 AI가 서로 달라요.'}${o ? ` 둘 다 고른 ${o.both}개 분야 중 ${o.same}개에서 같은 브랜드를 골랐어요.` : ''}</p></section>`;
  }
  const evidence = res.per.map(p => {
    const best = p.cells.reduce((a, b) => (b.rel > a.rel ? b : a));
    const r = p.row;
    const wr = r.week_rank ?? r.rank;
    const move = r.previous_rank == null ? '지난 측정과 비교 불가' : r.previous_rank > wr ? `지난 측정 ${r.previous_rank}위에서 올라옴` : r.previous_rank < wr ? `지난 측정 ${r.previous_rank}위에서 내려옴` : '지난 측정과 같은 순위';
    const cells = p.cells.map(c => `<span class="cell ${c.model_id === best.model_id ? 'me' : ''}" title="${esc(c.name)}"><em>${esc(c.name)}</em><b>${c.mentions}</b>/${c.total}</span>`).join('');
    return `<li><div class="ev-h"><a href="${categoryUrl(p.cat.key)}" target="_blank" rel="noopener">${esc(p.cat.name)}</a><span>고른 곳 <a class="ent" href="${entityUrl(r.slug)}" target="_blank" rel="noopener"><b>${esc(r.name)}</b></a> (이번 측정 ${r.week_rank ?? r.rank}위, ${move})</span></div>
      <div class="cells">${cells}</div>
      <p class="ev-n">파란 칸: 이 분야에서 고른 곳을 가장 많이 꼽은 AI(${esc(best.name)}). 숫자는 AI가 상위 브랜드를 꼽은 횟수 중 고른 곳이 나온 횟수(4주 합계).</p></li>`;
  }).join('');
  $app.innerHTML = `${banner()}
  <main class="result">
    <p class="eyebrow">AI 입맛 궁합 결과</p>
    <h1 class="big">내 입맛은<br><span class="nw"><span class="hl">${esc(top.name)}</span>${josa(top.name,'와/과').slice(top.name.length)}</span><br>가장 닮았어요</h1>
    <p class="lead">궁합 ${top.score}점. 고른 ${res.answered}개 분야 중 ${top.wins}개에서 ${esc(josa(top.name,'가/이'))} 내가 고른 곳을 다른 AI보다 많이 꼽았어요. 가장 안 맞는 AI는 ${esc(low.name)}(${low.score}점).</p>
    ${tendLine(top)}
    <ol class="bars">${res.ranking.map(aiBar).join('')}</ol>
    <div class="actions">
      <button class="primary" data-act="card">결과 카드 저장하기</button>
      <button class="secondary" data-act="link">친구와 비교 링크 복사</button>
      <button class="ghost" data-act="restart">다시 하기</button>
    </div>
    <p class="toast" id="toast" hidden></p>
    ${change}
    ${cmp}
    ${cits.length ? `<section><h3>${esc(josa(top.name,'가/이'))} 이 분야들에서 많이 인용한 곳</h3><p class="lead small">${cits.map(c => `${esc(c[0])} (${c[1]}개 답)`).join(', ')}. ${esc(top.name)}에게 물을 때 답의 근거가 되는 사이트입니다.</p></section>` : ''}
    <section><h3>분야별 근거</h3><ul class="evidence">${evidence}</ul></section>
    <section class="again"><p><b>다음 측정 주 ${esc(nextWeek(state.data.meta.week_start))}(일)부터.</b> AI 답은 매주 바뀌어요. 고른 내용은 이 브라우저에만 저장해 두니, 측정이 끝난 뒤 다시 열면 같은 고름으로 바로 재측정하고 이번 결과와 비교해 보여 드려요.</p></section>
  </main>${footer()}`;
}

function renderAbout() {
  const d = state.data;
  $app.innerHTML = `${banner()}<main class="about">
  <h2>계산 방법</h2>
  <ol>
    <li>분야마다 GenRank.com API v2 <code>/categories/{key}/matrix</code>가 주는 AI별 4주 숫자를 씁니다. trials는 그 AI가 이 분야 질문에 답한 횟수, mentions는 그중 브랜드가 나온 횟수입니다.</li>
    <li>AI마다 "상위 ${d.categories[0]?.rows.length || 8}개 브랜드가 나온 횟수 합" 가운데 내가 고른 브랜드의 몫을 구합니다.</li>
    <li>같은 분야 안에서 몫이 가장 큰 AI를 1로 두고 나머지를 비율로 바꿉니다.</li>
    <li>내가 고른 분야들의 평균을 100점 만점으로 바꾼 것이 궁합 점수입니다. 잘 몰라요로 넘긴 분야는 빠집니다.</li>
    <li>순위와 지난 측정 순위는 <code>/categories/{key}/rankings</code>, 인용한 곳은 <code>/categories/{key}/citations</code>, 측정 주는 <code>/runs</code>에서 옵니다.</li>
  </ol>
  <p>궁합 점수와 문장은 이 앱의 계산입니다. 원래 숫자는 결과 화면 '분야별 근거'에 그대로 보입니다. API 키는 저장소와 화면에 없고, 측정이 끝난 주에 한 번 받아 둔 응답을 씁니다.</p>
  <button class="primary" data-act="home">처음으로</button></main>${footer()}`;
}

async function toast(msg) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.hidden = false; setTimeout(() => { t.hidden = true; }, 2600);
}

$app.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-pick]'); if (!b) return;
  const act = b.dataset.act;
  if (b.dataset.pick) {
    state.picks[state.data.categories[state.step].key] = b.dataset.pick;
    b.classList.add('chosen');
    setTimeout(next, 160); return;
  }
  e.preventDefault();
  if (act === 'go') { state.step = 0; state.picks = {}; renderQuestion(); }
  else if (act === 'skip') { delete state.picks[state.data.categories[state.step].key]; next(); }
  else if (act === 'back') { state.step = Math.max(0, state.step - 1); renderQuestion(); }
  else if (act === 'restart') { state.step = 0; state.picks = {}; renderStart(); }
  else if (act === 'replay') { const c = thisWeekEntry(); state.picks = usablePicks(c.picks); renderResult(); window.scrollTo(0, 0); }
  else if (act === 'remeasure') { const p = previousEntry(); state.picks = usablePicks(p.picks); renderResult(); window.scrollTo(0, 0); }
  else if (act === 'about') { renderAbout(); window.scrollTo(0, 0); }
  else if (act === 'home') { state.result ? renderResult() : renderStart(); }
  else if (act === 'link') {
    const url = encodeShare(state.result);
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 친구가 열면 내 결과와 비교할 수 있어요.'); }
    catch { prompt('이 링크를 복사해 보내 주세요', url); }
  } else if (act === 'card') {
    const blob = await drawCard(state.data, state.result);
    const file = new File([blob], 'ai-ipmat.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: 'AI 입맛 궁합 ' + encodeShare(state.result) }); return; } catch { }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ai-ipmat.png'; a.click();
    toast('결과 카드를 저장했어요.');
  }
});

function next() {
  state.step++;
  if (state.step >= state.data.categories.length) { renderResult(); } else { renderQuestion(); }
  window.scrollTo(0, 0);
}

(async function init() {
  $app.innerHTML = `<main class="start"><p class="lead">GenRank.com 측정값을 불러오는 중...</p></main>`;
  try {
    state.data = await loadIndex();
    try { const vr = await fetch('data/verify.json?v=' + Date.now()); if (vr.ok) state.verify = await vr.json(); } catch (e) { state.verify = null; }
    state.friend = decodeShare();
    renderStart();
  } catch (e) {
    $app.innerHTML = `<main class="start"><h2>데이터를 불러오지 못했어요</h2><p class="lead">잠시 뒤 다시 시도해 주세요. (${esc(e.message)})</p><button class="primary" onclick="location.reload()">다시 시도</button></main>`;
  }
})();
// 시험용 훅: 자동 점검 스크립트가 상태를 볼 수 있게
window.__ipmat = state;
window.__ipmatCard = () => drawCard(state.data, state.result);
window.__ipmatLink = () => encodeShare(state.result);
