import {
  ACHIEVEMENTS,
  isUnlocked,
  unlockedCount,
  type AchievementId,
  type LifetimeProgress,
} from '../achievements/achievements';
import { zonesForVision, type ColorVision } from '../a11y/zonePalette';
import { formatDuration, type SessionSummary } from '../session/RideSession';
import type { HistoryEntry } from '../storage/SaveStore';
import {
  PHASE_LABEL,
  formatPlanMarkdown,
  nextOpenPlanDay,
  planCompletion,
  type PlanProgress,
} from '../training/periodization';

export function renderHistoryHtml(history: HistoryEntry[]): string {
  if (history.length === 0) return '<p class="hint">尚無歷史紀錄。</p>';
  return history
    .map(
      (h) =>
        `<div class="history-row"><strong>${h.workoutName}</strong> ${h.routeName ?? ''} ${formatDuration(h.elapsedSec)} · ${Math.round(h.avgWatts)} W · NP ${Math.round(h.npWatts)} · TSS ${h.tss.toFixed(1)}</div>`,
    )
    .join('');
}

export function renderAchievementsHtml(progress: LifetimeProgress): { progressText: string; body: string } {
  return {
    progressText: `已解鎖 ${unlockedCount(progress)} / ${ACHIEVEMENTS.length}　累積 ${progress.totalDistanceKm.toFixed(1)} km　TSS ${progress.totalTss.toFixed(0)}`,
    body: ACHIEVEMENTS.map((a) => {
      const open = isUnlocked(progress, a.id);
      return `<div class="achievement-row${open ? '' : ' locked'}"><strong>${open ? '★' : '☆'} ${a.name}</strong><span>${a.category} · ${a.description}</span></div>`;
    }).join(''),
  };
}

export function renderUnlocksHtml(ids: AchievementId[]): string {
  if (ids.length === 0) return '';
  return (
    '<p class="hint">本節解鎖</p>' +
    ids
      .map((id) => {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return '';
        return `<div class="unlock-row"><strong>${def.name}</strong><span>${def.description}</span></div>`;
      })
      .join('')
  );
}

export function renderSummaryHtml(summary: SessionSummary, vision: ColorVision, extra: string[] = []): string {
  const zoneLines = zonesForVision(vision)
    .map((z) => {
      const sec = summary.zoneTimes[z.id] ?? 0;
      return `<div><span><i class="zone-dot" style="background:${z.color}"></i> ${z.id} ${z.name}</span><strong>${formatDuration(sec)}</strong></div>`;
    })
    .join('');
  return [
    `<div><span>課表</span><strong>${summary.workoutName}</strong></div>`,
    `<div><span>時間</span><strong>${formatDuration(summary.elapsedSec)}</strong></div>`,
    `<div><span>距離</span><strong>${summary.distanceKm.toFixed(2)} km</strong></div>`,
    `<div><span>平均功率</span><strong>${Math.round(summary.avgWatts)} W</strong></div>`,
    `<div><span>最大功率</span><strong>${Math.round(summary.peakWatts)} W</strong></div>`,
    `<div><span>NP</span><strong>${Math.round(summary.npWatts)} W</strong></div>`,
    `<div><span>IF</span><strong>${summary.intensityFactor.toFixed(2)}</strong></div>`,
    `<div><span>TSS</span><strong>${summary.tss.toFixed(1)}</strong></div>`,
    `<div><span>做功</span><strong>${summary.kilojoules.toFixed(1)} kJ</strong></div>`,
    `<div><span>卡路里</span><strong>${Math.round(summary.caloriesKcal)} kcal</strong></div>`,
    `<div><span>FTP</span><strong>${summary.ftpWatts} W</strong></div>`,
    `<div><span>體重</span><strong>${summary.weightKg} kg</strong></div>`,
    `<div><span>達成率</span><strong>${Math.round(summary.compliance * 100)}%</strong></div>`,
    `<div><span>主力段達成</span><strong>${Math.round(summary.workCompliance * 100)}%</strong></div>`,
    `<div><span>路段</span><strong>${summary.stageName}</strong></div>`,
    `<div><span>超越</span><strong>${summary.overtakes}</strong></div>`,
    `<div><span>被超越</span><strong>${summary.overtaken}</strong></div>`,
    `<div><span>拉開</span><strong>${summary.dropped}</strong></div>`,
    `<div><span>同行</span><strong>${summary.escorts}</strong></div>`,
    `<div><span>吸入</span><strong>${summary.drafts}</strong></div>`,
    `<div><span>追趕</span><strong>${summary.catchups}</strong></div>`,
    ...extra.map((line) => `<div><span>本節</span><strong>${line}</strong></div>`),
    zoneLines,
  ].join('');
}

export function renderPlanHtml(progress: PlanProgress | null): string {
  if (!progress) return '<p class="hint">尚未產生計畫。設定 FTP 與每週天數後按「產生四周計畫」。</p>';
  const { done, total, ratio } = planCompletion(progress);
  const next = nextOpenPlanDay(progress);
  const weeks = [1, 2, 3, 4]
    .map((week) => {
      const days = progress.plan.days.filter((d) => d.week === week);
      const phase = days[0]?.phase ?? 'base';
      const rows = days
        .map((d) => {
          const mark = d.rest ? '休' : progress.completedIds.includes(d.id) ? '✓' : '○';
          return `<div class="plan-day${d.rest ? ' rest' : ''}"><strong>${mark} 週${'一二三四五六日'[d.weekday - 1]} ${d.title}</strong><span>${d.durationMin} 分 · TSS ${d.targetTss}</span></div>`;
        })
        .join('');
      return `<h3>第 ${week} 週 · ${PHASE_LABEL[phase]}</h3>${rows}`;
    })
    .join('');
  const nextLine = next ? `下一堂：${next.title}` : '四周訓練日皆已完成。';
  return `<p class="hint">進度 ${done} / ${total}（${Math.round(ratio * 100)}%）· ${nextLine}</p>${weeks}<pre class="plan-md">${escapeHtml(formatPlanMarkdown(progress))}</pre>`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
