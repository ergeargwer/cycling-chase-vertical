import type { IntervalSnapshot } from '../training/IntervalEngine';

export interface ThreeWorkoutHud {
  active: boolean;
  inBand: boolean;
  lines: string[];
}

function formatRemain(sec: number): string {
  const total = Math.max(0, Math.ceil(Number.isFinite(sec) ? sec : 0));
  const mm = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const ss = (total % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

/** 3D HUD 課表列：目標功率帶、倒數、達成率。 */
export function formatThreeWorkoutHud(snap: IntervalSnapshot, ftpWatts: number): ThreeWorkoutHud {
  if (!snap.active) {
    return { active: false, inBand: true, lines: ['自由騎'] };
  }
  const ftp = Number.isFinite(ftpWatts) && ftpWatts > 0 ? ftpWatts : 200;
  const lowPct = Math.round(snap.lowRatio * 100);
  const highPct = Math.round(snap.highRatio * 100);
  const lowW = Math.round(snap.lowRatio * ftp);
  const highW = Math.round(snap.highRatio * ftp);
  const band = snap.inBand ? '帶內' : '偏離目標帶';
  const mode = snap.mode === 'erg' ? 'ERG' : '自由';
  const done = snap.completed ? ' · 完成' : '';
  return {
    active: true,
    inBand: snap.inBand,
    lines: [
      `${snap.planName} · ${snap.segmentName}${done}`,
      `目標 ${lowPct}–${highPct}% FTP · ${lowW}–${highW} W`,
      `倒數 ${formatRemain(snap.segmentRemainSec)} · 達成 ${Math.round(snap.compliance * 100)}% · ${band} · ${mode}`,
    ],
  };
}
