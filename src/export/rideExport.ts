import type { HistoryEntry } from '../storage/SaveStore';

export interface RideExportPayload {
  exportedAt: string;
  app: 'cycling-chase-vertical';
  version: string;
  rides: HistoryEntry[];
}

const CSV_COLUMNS: { key: keyof HistoryEntry | 'routeName'; header: string }[] = [
  { key: 'at', header: '時間戳' },
  { key: 'elapsedSec', header: '秒數' },
  { key: 'distanceKm', header: '距離km' },
  { key: 'avgWatts', header: '平均功率' },
  { key: 'maxWatts', header: '最大功率' },
  { key: 'npWatts', header: 'NP' },
  { key: 'intensityFactor', header: 'IF' },
  { key: 'tss', header: 'TSS' },
  { key: 'caloriesKcal', header: '卡路里' },
  { key: 'ftpWatts', header: 'FTP' },
  { key: 'workoutName', header: '課表' },
  { key: 'compliance', header: '達成率' },
  { key: 'routeName', header: '路線' },
];

export function buildExportPayload(rides: HistoryEntry[], version = '0.4.0'): RideExportPayload {
  return {
    exportedAt: new Date().toISOString(),
    app: 'cycling-chase-vertical',
    version,
    rides: rides.map((r) => ({ ...r })),
  };
}

export function historyToJson(rides: HistoryEntry[], version = '0.4.0'): string {
  return `${JSON.stringify(buildExportPayload(rides, version), null, 2)}\n`;
}

export function historyToCsv(rides: HistoryEntry[]): string {
  const header = CSV_COLUMNS.map((c) => c.header).join(',');
  const rows = rides.map((ride) =>
    CSV_COLUMNS.map((col) => csvCell(readField(ride, col.key))).join(','),
  );
  return `\uFEFF${[header, ...rows].join('\n')}\n`;
}

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportFilename(kind: 'csv' | 'json', at = new Date()): string {
  const stamp = at.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `cycling-chase-rides-${stamp}.${kind}`;
}

function readField(ride: HistoryEntry, key: keyof HistoryEntry | 'routeName'): unknown {
  if (key === 'routeName') return ride.routeName ?? '';
  if (key === 'at') return new Date(ride.at).toISOString();
  return ride[key];
}
