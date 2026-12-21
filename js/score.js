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
