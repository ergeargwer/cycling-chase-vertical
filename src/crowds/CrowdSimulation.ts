import {
  DESPAWN_AHEAD_GAP,
  DESPAWN_BEHIND_GAP,
  GAP_RATE,
} from '../config/constants';
import { CROWD_DEFINITIONS, CROWD_SPAWN_ORDER, PELOTON_CHASE_RATIO, type CrowdKind } from '../config/crowds';
import { isDraftingEligible } from '../events/DraftingModel';
import { detectPassEvents, type CrowdTrackState, type RideEvent } from '../events/PassDetector';
import { gapDelta } from '../power/ftpAnchor';
import { gradeAdjustedAnchor, gradeAdjustedPlayerRatio } from '../routes/gradePhysics';
import { windAdjustedAnchor, windAdjustedPlayerRatio } from '../weather/windModel';
import { projectGapToScreen, type ScreenPose } from '../world/projection';

export interface CrowdSnapshot {
  id: string;
  kind: CrowdKind;
  name: string;
  gap: number;
  lane: number;
  anchorRatio: number;
  pose: ScreenPose;
  placeholder: true;
}

interface LiveCrowd extends CrowdTrackState {
  lane: number;
  anchorRatio: number;
  name: string;
}

export class CrowdSimulation {
  private crowds: LiveCrowd[] = [];
  private spawnIndex = 0;
  private nextId = 1;
  private timeMs = 0;
  private spawnCooldown = 0.4;
  events: RideEvent[] = [];

  reset(): void {
    this.crowds = [];
    this.spawnIndex = 0;
    this.nextId = 1;
    this.timeMs = 0;
    this.spawnCooldown = 0.2;
    this.events = [];
  }

  spawn(kind: CrowdKind, gap?: number): LiveCrowd {
    const def = CROWD_DEFINITIONS[kind];
    const crowd: LiveCrowd = {
      id: `${kind}-${this.nextId++}`,
      kind,
      name: def.name,
      gap: gap ?? def.spawnGap,
      prevGap: gap ?? def.spawnGap,
      lane: def.lane,
      anchorRatio: def.anchorRatio,
      matchHoldSec: 0,
      escortFired: false,
      resolved: false,
      draftHoldSec: 0,
      draftFired: false,
      droppedFired: false,
      catchupFired: false,
    };
    this.crowds.push(crowd);
    return crowd;
  }

  update(dt: number, playerRatio: number, gradePct = 0, headwindMs = 0): RideEvent[] {
    this.timeMs += dt * 1000;
    this.spawnCooldown -= dt;
    const fired: RideEvent[] = [];
    const effectivePlayer = windAdjustedPlayerRatio(gradeAdjustedPlayerRatio(playerRatio, gradePct), headwindMs);

    if (this.crowds.filter((c) => c.gap > 0.05).length < 2 && this.spawnCooldown <= 0) {
      const kind = CROWD_SPAWN_ORDER[this.spawnIndex % CROWD_SPAWN_ORDER.length] ?? 'marathon';
      this.spawnIndex += 1;
      this.spawn(kind);
      this.spawnCooldown = 3.2;
    }

    if (playerRatio <= PELOTON_CHASE_RATIO) {
      const behind = this.crowds.some((c) => c.gap < 0);
      if (!behind && this.spawnCooldown <= 1.6) {
        this.spawn('peloton', -0.22);
      }
    }

    for (const crowd of this.crowds) {
      crowd.prevGap = crowd.gap;
      const effectiveAnchor = windAdjustedAnchor(gradeAdjustedAnchor(crowd.anchorRatio, gradePct), headwindMs);
      crowd.gap += gapDelta(effectivePlayer, effectiveAnchor, GAP_RATE, dt);
      fired.push(...detectPassEvents(crowd, playerRatio, dt, this.timeMs));
    }

    this.crowds = this.crowds.filter((c) => c.gap < DESPAWN_AHEAD_GAP && c.gap > DESPAWN_BEHIND_GAP);
    this.events.push(...fired);
    return fired;
  }

  snapshots(): CrowdSnapshot[] {
    return this.crowds
      .map((c) => ({
        id: c.id,
        kind: c.kind,
        name: c.name,
        gap: c.gap,
        lane: c.lane,
        anchorRatio: c.anchorRatio,
        pose: projectGapToScreen(c.gap, c.lane),
        placeholder: true as const,
      }))
      .sort((a, b) => a.pose.depth - b.pose.depth);
  }

  get liveCount(): number {
    return this.crowds.length;
  }

  isDrafting(playerRatio: number): boolean {
    return this.crowds.some((c) => isDraftingEligible(c.kind, c.gap, playerRatio, c.anchorRatio));
  }
}
