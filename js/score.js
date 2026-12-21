// 궁합 계산. 정해진 규칙만 쓴다(모델 판단 없음).
// 분야 c 에서 내가 고른 브랜드 e, AI s 에 대해
//   몫(s) = AI s 의 4주 답에서 e 가 나온 횟수 / AI s 가 이 분야 상위 브랜드들을 꼽은 횟수 합
// 같은 분야 안에서 몫이 가장 큰 AI 를 1로 두고 나머지를 비율로 바꾼 뒤(상대 몫),
// 내가 답한 분야들의 상대 몫 평균 x 100 = 궁합 점수.
// 원래 숫자(trials, mentions)는 GenRank.com API matrix 응답 그대로다.

export function categoryShares(cat, pickId, surfaces) {
  const row = cat.rows.find(r => r.id === pickId);
  if (!row) return null;
  const out = surfaces.map(s => {
    const total = cat.rows.reduce((a, r) => a + (r.cells.find(x => x.model_id === s.model_id)?.mentions || 0), 0);
    const cell = row.cells.find(x => x.model_id === s.model_id) || { mentions: 0, trials: 0 };
    return { model_id: s.model_id, name: s.name, mentions: cell.mentions, trials: cell.trials, total, share: total > 0 ? cell.mentions / total : 0 };
  });
  const max = Math.max(...out.map(o => o.share));
  if (!(max > 0)) return { row, cells: out, usable: false };
  out.forEach(o => { o.rel = o.share / max; });
  return { row, cells: out, usable: true };
}

export function compatibility(data, picks) {
  const per = [];
  for (const cat of data.categories) {
    const id = picks[cat.key];
    if (!id) continue;
    const r = categoryShares(cat, id, data.surfaces);
    if (r && r.usable) per.push({ cat, ...r });
  }
  const ranking = data.surfaces.map(s => {
    const vals = per.map(p => p.cells.find(c => c.model_id === s.model_id).rel);
    const score = vals.length ? Math.round(100 * vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    const wins = per.filter(p => p.cells.find(c => c.model_id === s.model_id).rel === 1).length;
    return { model_id: s.model_id, name: s.name, score, wins };
  }).sort((a, b) => b.score - a.score || b.wins - a.wins);
  return { per, ranking, answered: per.length };
}

// 친구 비교: 같은 분야에서 같은 브랜드를 고른 수
export function overlap(picksA, picksB) {
  let same = 0, both = 0;
  for (const k of Object.keys(picksA)) {
    if (picksB[k]) { both++; if (picksA[k] === picksB[k]) same++; }
  }
  return { same, both };
}

// AI 경향: 이 AI가 다른 AI 평균보다 몇 배 자주 꼽은 브랜드(분야 안 몫 기준, 이 AI 언급 5번 이상만)
export function tendencies(data, modelId, n = 2) {
  const out = [];
  for (const cat of data.categories) {
    const totals = data.surfaces.map(s => cat.rows.reduce((a, r) => a + (r.cells.find(x => x.model_id === s.model_id)?.mentions || 0), 0));
    for (const r of cat.rows) {
      const sh = data.surfaces.map((s, i) => totals[i] > 0 ? (r.cells.find(x => x.model_id === s.model_id)?.mentions || 0) / totals[i] : 0);
      const idx = data.surfaces.findIndex(s => s.model_id === modelId);
      const mine = r.cells.find(x => x.model_id === modelId)?.mentions || 0;
      const others = sh.filter((_, i) => i !== idx); const avg = others.reduce((a, b) => a + b, 0) / others.length;
      if (mine >= 5 && avg > 0) out.push({ cat, row: r, ratio: sh[idx] / avg, mine });
    }
  }
  return out.sort((a, b) => b.ratio - a.ratio).filter(x => x.ratio >= 1.3).slice(0, n);
}

// 이번 측정에서 AI끼리 가장 크게 갈린 브랜드(언급 최대와 최소 차이)
export function biggestSplit(data) {
  let best = null;
  for (const cat of data.categories) for (const r of cat.rows) {
    const m = r.cells.map(c => ({ c, s: data.surfaces.find(x => x.model_id === c.model_id) })).filter(x => x.s);
    const hi = m.reduce((a, b) => (b.c.mentions > a.c.mentions ? b : a)), lo = m.reduce((a, b) => (b.c.mentions < a.c.mentions ? b : a));
    const gap = hi.c.mentions - lo.c.mentions;
    if (!best || gap > best.gap) best = { cat, row: r, hi, lo, gap };
  }
  return best;
}
