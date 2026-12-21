// 결과 공유 카드(1080x1350 PNG)를 canvas 로 그린다. 외부 요청 없음.
const ACCENT = '#2747E8', INK = '#111111', SUB = '#6B6B6B', LINE = '#E6E6E6';

export async function drawCard(data, result) {
  await document.fonts.ready;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
  g.fillStyle = ACCENT; g.fillRect(0, 0, W, 16);
  const top = result.ranking[0];
  g.fillStyle = SUB; g.font = '600 40px Pretendard'; g.fillText('AI 입맛 궁합', 80, 140);
  g.fillStyle = INK; g.font = '800 88px Pretendard'; g.fillText('내 입맛은', 80, 270);
  g.fillStyle = ACCENT; g.font = '800 120px Pretendard'; fitText(g, top.name, 80, 410, W - 160, 120);
  g.fillStyle = INK; g.font = '800 88px Pretendard'; g.fillText(josaCard(top.name) + ' 가장 닮았어요', 80, 520);
  g.fillStyle = SUB; g.font = '500 36px Pretendard';
  g.fillText(`궁합 ${top.score}점, ${result.answered}개 분야 중 ${top.wins}개에서 가장 많이 겹침`, 80, 590);
  let y = 680;
  for (const r of result.ranking) {
    const isTop = r.model_id === top.model_id;
    g.fillStyle = isTop ? INK : SUB; g.font = (isTop ? '800 ' : '600 ') + '38px Pretendard';
    g.fillText(r.name, 80, y + 34);
    g.fillStyle = LINE; g.fillRect(430, y + 6, 460, 36);
    g.fillStyle = isTop ? ACCENT : '#9A9A9A'; g.fillRect(430, y + 6, Math.max(8, 460 * r.score / 100), 36);
    g.fillStyle = INK; g.font = '700 38px Pretendard'; g.textAlign = 'right'; g.fillText(String(r.score), W - 80, y + 36); g.textAlign = 'left';
    y += 78;
  }
  g.fillStyle = LINE; g.fillRect(80, H - 220, W - 160, 2);
  g.fillStyle = SUB; g.font = '500 30px Pretendard';
  const m = data.meta;
  g.fillText(`출처: GenRank.com  측정 주 ${m.week_start || ''}, AI별 4주 합계`, 80, H - 165);
  g.fillText('AI가 답에서 자주 꼽은 횟수로 계산, 품질 순위 아님', 80, H - 120);
  g.fillStyle = INK; g.font = '700 34px Pretendard'; g.fillText('나도 해 보기  didrod205.github.io/ai-ipmat', 80, H - 50);
  if (m.sample) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.35); g.fillStyle = 'rgba(39,71,232,0.12)'; g.font = '800 140px Pretendard'; g.textAlign = 'center'; g.fillText('시험 데이터', 0, 0); g.restore();
  }
  return await new Promise(res => c.toBlob(res, 'image/png'));
}

function fitText(g, text, x, y, maxW, size) {
  let s = size;
  while (s > 48) { g.font = `800 ${s}px Pretendard`; if (g.measureText(text).width <= maxW) break; s -= 6; }
  g.fillText(text, x, y);
}

function josaCard(name) {
  const code = String(name).slice(-1).charCodeAt(0);
  const has = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 !== 0;
  return has ? '과' : '와';
}
