import { DROP_GAP, MATCH_HOLD_SEC, PASS_GAP } from '../config/constants';
import { FTP_ANCHORS, isMatchingCrowd } from '../power/ftpAnchor';
import type { CrowdKind } from '../config/crowds';
import { DRAFT_HOLD_SEC, isDraftingEligible } from './DraftingModel';

export type RideEventType = 'overtake' | 'overtaken' | 'dropped' | 'escort' | 'draft' | 'catchup';

export interface RideEvent {
  type: RideEventType;
  crowdId: string;
  kind: CrowdKind;
  atMs: number;
}

export interface CrowdTrackState {
  id: string;
  kind: CrowdKind;
  gap: number;
  prevGap: number;
  matchHoldSec: number;
  escortFired: boolean;
  resolved: boolean;
  /** 該組巡航 %FTP；缺省時回退路跑基準 55%。 */
  anchorRatio?: number;
  draftHoldSec?: number;
  draftFired?: boolean;
  droppedFired?: boolean;
  catchupFired?: boolean;
}

export function crowdMatchAnchor(crowd: Pick<CrowdTrackState, 'anchorRatio'>): number {
  return crowd.anchorRatio ?? FTP_ANCHORS.match;
}

export function isDroppedBehindCrowd(playerRatio: number, anchorRatio: number): boolean {
  return playerRatio <= FTP_ANCHORS.dropped + 0.02 || playerRatio <= anchorRatio - 0.13;
}

export function detectPassEvents(
  crowd: CrowdTrackState,
  playerRatio: number,
  dt: number,
  nowMs: number,
): RideEvent[] {
  const events: RideEvent[] = [];
  const anchor = crowdMatchAnchor(crowd);
  const crossedForward = crowd.prevGap > PASS_GAP && crowd.gap <= PASS_GAP;
  const crossedFromBehind = crowd.prevGap < -PASS_GAP && crowd.gap >= -PASS_GAP;

  if (!crowd.resolved) {
    if (crossedForward && playerRatio > anchor + 0.02) {
      events.push({ type: 'overtake', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
      crowd.resolved = true;
    } else if (crossedFromBehind && playerRatio < anchor) {
      events.push({ type: 'overtaken', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
      crowd.resolved = true;
    }

    if (!crowd.resolved && crowd.prevGap > 0 && crowd.gap >= DROP_GAP && isDroppedBehindCrowd(playerRatio, anchor)) {
      events.push({ type: 'dropped', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
      crowd.resolved = true;
      crowd.droppedFired = true;
    }

    if (!crowd.escortFired && crowd.gap > 0.08 && crowd.gap < 0.55 && isMatchingCrowd(playerRatio, anchor)) {
      crowd.matchHoldSec += dt;
      if (crowd.matchHoldSec >= MATCH_HOLD_SEC) {
        crowd.escortFired = true;
        events.push({ type: 'escort', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
      }
    } else if (!isMatchingCrowd(playerRatio, anchor)) {
      crowd.matchHoldSec = 0;
    }

    if (!crowd.draftFired && isDraftingEligible(crowd.kind, crowd.gap, playerRatio, anchor)) {
      crowd.draftHoldSec = (crowd.draftHoldSec ?? 0) + dt;
      if ((crowd.draftHoldSec ?? 0) >= DRAFT_HOLD_SEC) {
        crowd.draftFired = true;
        events.push({ type: 'draft', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
      }
    } else if (!isDraftingEligible(crowd.kind, crowd.gap, playerRatio, anchor)) {
      crowd.draftHoldSec = 0;
    }
  }

  if (crowd.droppedFired && !crowd.catchupFired) {
    const closing = crowd.gap < crowd.prevGap - 1e-6;
    if (closing && playerRatio > anchor + 0.02 && crowd.gap < DROP_GAP && crowd.gap > PASS_GAP) {
      crowd.catchupFired = true;
      events.push({ type: 'catchup', crowdId: crowd.id, kind: crowd.kind, atMs: nowMs });
    }
  }

  return events;
}

export function eventBanner(event: RideEvent, windSuffix = ''): string {
  const suffix = windSuffix;
  if (event.kind === 'baishatun') {
    if (event.type === 'overtake') return `輕聲超越 · 繞境隊伍仍在前進${suffix}`;
    if (event.type === 'escort') return `同行護送 · 白沙屯${suffix}`;
    if (event.type === 'dropped') return `繞境隊伍仍在前方緩行${suffix}`;
    if (event.type === 'catchup') return `重新跟上繞境隊伍${suffix}`;
    if (event.type === 'overtaken') return `繞境隊伍從旁緩緩經過${suffix}`;
    return `繞境隊伍${suffix}`;
  }
  const name = event.kind === 'marathon' ? '路跑人群' : '單車集團';
  if (event.type === 'overtake') return `超越 ${name}${suffix}`;
  if (event.type === 'overtaken') return `被 ${name} 超越${suffix}`;
  if (event.type === 'dropped') return `${name} 拉開了${suffix}`;
  if (event.type === 'escort') return `咬住 ${name}${suffix}`;
  if (event.type === 'draft') return `吸入單車集團 · 功率節省${suffix}`;
  if (event.type === 'catchup') return `追趕 ${name}${suffix}`;
  return `${name}${suffix}`;
}
