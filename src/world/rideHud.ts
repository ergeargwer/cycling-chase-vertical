import { zoneColor, type ColorVision } from '../a11y/zonePalette';
import { classifyEffort } from '../power/ftpAnchor';
import type { PowerZoneId } from '../power/powerZones';
import type { WeatherId } from '../weather/windModel';
import { weatherHudLabel } from '../weather/windModel';
import type { HeartRateZoneId } from '../heart/heartRate';

export interface RideHudInput {
  smoothedWatts: number;
  ftpRatio: number;
  displayKmh: number;
  sprinting: boolean;
  zoneId: PowerZoneId;
  zoneName: string;
  cadenceRpm: number;
  ftpWatts: number;
  sourceLabel: string;
  phaseLabel: string;
  matchRatio: number;
  npWatts: number;
  routeName: string;
  gradeLabel: string;
  remainKm: number;
  stageName: string;
  distanceKm: number;
  elapsedSec: number;
  fpsTag: string;
  overtakes: number;
  overtaken: number;
  dropped: number;
  escorts: number;
  drafts: number;
  catchups: number;
  workoutLine: string;
  draftLine: string;
  colorVision: ColorVision;
  heartRateBpm: number;
  hrZoneId: HeartRateZoneId;
  hrZoneName: string;
  hrLive: boolean;
  decouplingLabel: string;
  weatherId: WeatherId;
  ghostLine: string;
}

export function formatRideHud(input: RideHudInput): string {
  const band = classifyEffort(input.ftpRatio, input.matchRatio);
  const bandLabel: Record<typeof band, string> = {
    dropped: '被拉開區',
    losing: '慢於前方人群',
    match: '與前方同速',
    gaining: '緩追',
    overtake: '超越區',
  };
  const mm = Math.floor(input.elapsedSec / 60)
    .toString()
    .padStart(2, '0');
  const ss = Math.floor(input.elapsedSec % 60)
    .toString()
    .padStart(2, '0');
  const sprintTag = input.sprinting ? '  衝刺' : '';
  const zoneHex = zoneColor(input.zoneId, input.colorVision);
  const hrSrc = input.hrLive ? '心率帶' : '模擬心率';
  return [
    `${Math.round(input.smoothedWatts)} W    ${Math.round(input.ftpRatio * 100)}% FTP    ${input.displayKmh.toFixed(1)} km/h${sprintTag}`,
    `${input.zoneId} ${input.zoneName}  ${zoneHex}    踏頻 ${Math.round(input.cadenceRpm)}    FTP ${input.ftpWatts} W    ${input.sourceLabel}    ${input.phaseLabel}`,
    `心率 ${Math.round(input.heartRateBpm)}    ${input.hrZoneId} ${input.hrZoneName}    ${hrSrc}    ${input.decouplingLabel}`,
    `${bandLabel[band]}    前方錨點 ${Math.round(input.matchRatio * 100)}%    NP ${Math.round(input.npWatts)} W    ${weatherHudLabel(input.weatherId)}`,
    `${input.routeName}    坡度 ${input.gradeLabel}    剩 ${input.remainKm.toFixed(2)} km`,
    `${input.stageName}    ${input.distanceKm.toFixed(2)} km    ${mm}:${ss}${input.fpsTag}`,
    `超越 ${input.overtakes}  被超 ${input.overtaken}  拉開 ${input.dropped}  同行 ${input.escorts}  吸入 ${input.drafts}  追趕 ${input.catchups}`,
    input.ghostLine,
    input.workoutLine,
    input.draftLine,
  ]
    .filter((line) => line.length > 0)
    .join('\n');
}

export function ghostHudLine(opts: {
  racing: boolean;
  hasGhost: boolean;
  gap: number;
  ghostWatts: number;
}): string {
  if (!opts.hasGhost) return '幽靈：尚無最佳騎乘';
  if (!opts.racing) return `幽靈待命 · ${Math.round(opts.ghostWatts)} W`;
  if (opts.gap > 0.04) return `幽靈在前方 ${opts.gap.toFixed(2)} · ${Math.round(opts.ghostWatts)} W`;
  if (opts.gap < -0.04) return `領先幽靈 ${(-opts.gap).toFixed(2)} · ${Math.round(opts.ghostWatts)} W`;
  return `與幽靈並騎 · ${Math.round(opts.ghostWatts)} W`;
}
