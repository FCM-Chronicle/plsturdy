import type { RpgState } from '../types/rpg';
import { EQUIPMENT_MAP } from './rpgData';
import { computeTotalStats, getRankTier } from './rpgEngine';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * 서버 없이 로컬에서 바로 공유 가능한 랭커/런 기록 PNG 카드 생성 (Stage 1 공유)
 */
export async function generateAndShareRpgCard(params: {
  rpg: RpgState;
  coins: number;
  overallStreak: number;
  businessDate: string;
}): Promise<'shared' | 'downloaded' | 'failed'> {
  try {
    const { rpg, coins, overallStreak, businessDate } = params;
    const width = 900;
    const height = 520;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    // 다크 사파이어 배경 그라데이션
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#0b1224');
    bgGrad.addColorStop(0.55, '#13203d');
    bgGrad.addColorStop(1, '#1b1636');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 아케인 글로우 오라
    const glow1 = ctx.createRadialGradient(180, 110, 10, 180, 110, 280);
    glow1.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    glow1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(740, 410, 10, 740, 410, 260);
    glow2.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    glow2.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    // 외곽 유리 카드 프레임
    drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 32);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    const rankTier = getRankTier(rpg.level);
    const stats = computeTotalStats(rpg);
    const totalBossKills = Object.values(rpg.bossKills).reduce((a, b) => a + b, 0);
    const weaponId = rpg.equipped.weapon;
    const weaponDef = weaponId ? EQUIPMENT_MAP[weaponId] : null;
    const weaponLv = weaponId ? rpg.ownedEquipment[weaponId]?.level ?? 0 : 0;

    // 헤더
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText('PLSSTURDY · ARCANE WAVE RPG', 64, 84);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(businessDate, width - 64, 84);
    ctx.textAlign = 'left';

    // 타이틀 & 레벨
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 48px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText(`Lv.${rpg.level}  ${rankTier.title}`, 64, 152);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText(
      `최고 웨이브 W-${rpg.highestWave}  ·  현재 W-${rpg.wave}  ·  올클리어 ${overallStreak}일`,
      64,
      196,
    );

    // 핵심 지표 4칸
    const cards = [
      { label: '총 적 처치', value: `${rpg.totalKills}마리` },
      { label: '보스 처치', value: `${totalBossKills}회` },
      { label: '보유 코인', value: `${coins}C` },
      { label: '전투력 스탯', value: `STR ${stats.str} / CON ${stats.con}` },
    ];

    const boxW = (width - 128 - 36) / 4;
    cards.forEach((c, i) => {
      const bx = 64 + i * (boxW + 12);
      const by = 232;
      drawRoundedRect(ctx, bx, by, boxW, 108, 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
      ctx.fillText(c.label, bx + 18, by + 36);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
      ctx.fillText(c.value, bx + 18, by + 78);
    });

    // 장착 무기 하단 바
    drawRoundedRect(ctx, 64, 368, width - 128, 86, 20);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText('대표 장착 무기', 88, 400);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText(
      weaponDef ? `${weaponDef.name}${weaponLv > 0 ? ` +${weaponLv}` : ''}` : '장착 무기 없음',
      88,
      436,
    );

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (!blob) return 'failed';

    const fileName = `plsturdy-rank-W${rpg.highestWave}-${businessDate}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });

    if (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: `PlsSturdy Lv.${rpg.level} (최고 W-${rpg.highestWave})`,
        text: `PlsSturdy 아케인 웨이브 RPG 기록 공유!`,
        files: [file],
      });
      return 'shared';
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return 'shared';
    return 'failed';
  }
}
