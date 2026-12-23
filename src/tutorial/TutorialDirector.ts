export type TutorialStepId = 'power' | 'overtake' | 'workout' | 'done';

export interface TutorialStep {
  id: TutorialStepId;
  title: string;
  body: string;
  hint: string;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'power',
    title: '功率與 %FTP',
    body: '人群速度錨在 %FTP，不是絕對時速。FTP 200 W 踩 110 W，就是 55%。同一比例下，FTP 不同的人相對位移相同。',
    hint: '試著拖動功率滑桿，或按 2 設成 55%。',
  },
  {
    id: 'overtake',
    title: '超越前方人群',
    body: '明顯高於該組巡航就能追上。路跑巡航 55%，踩到 80% 以上，人群會從畫面上方接近、變大，然後被你超越。',
    hint: '按 4 設成 80%，等待超越；也可按下一步。',
  },
  {
    id: 'workout',
    title: '選擇課表',
    body: '自由騎由你自己配速。選課表後會出現目標功率帶；ERG 模式會把模擬器（以及預留的訓練台）設到目標瓦數。',
    hint: '打開課表下拉選單看一組課表，或維持自由騎。',
  },
] as const;

export interface TutorialSnapshot {
  active: boolean;
  skipped: boolean;
  completed: boolean;
  index: number;
  step: TutorialStep | null;
  total: number;
}

export class TutorialDirector {
  active = false;
  skipped = false;
  completed = false;
  index = 0;
  seenWorkoutSelect = false;
  seenOvertake = false;
  seenPowerChange = false;

  startIfNeeded(alreadyDone: boolean): TutorialSnapshot {
    if (alreadyDone) {
      this.active = false;
      this.completed = true;
      return this.snapshot();
    }
    this.active = true;
    this.skipped = false;
    this.completed = false;
    this.index = 0;
    return this.snapshot();
  }

  skip(): TutorialSnapshot {
    this.active = false;
    this.skipped = true;
    this.completed = true;
    return this.snapshot();
  }

  next(): TutorialSnapshot {
    if (!this.active) return this.snapshot();
    if (this.index >= TUTORIAL_STEPS.length - 1) return this.complete();
    this.index += 1;
    return this.snapshot();
  }

  complete(): TutorialSnapshot {
    this.active = false;
    this.completed = true;
    this.skipped = false;
    this.index = TUTORIAL_STEPS.length;
    return this.snapshot();
  }

  notePowerChanged(): TutorialSnapshot {
    this.seenPowerChange = true;
    if (this.active && this.current()?.id === 'power') return this.next();
    return this.snapshot();
  }

  noteOvertake(): TutorialSnapshot {
    this.seenOvertake = true;
    if (this.active && this.current()?.id === 'overtake') return this.next();
    return this.snapshot();
  }

  noteWorkoutSelect(): TutorialSnapshot {
    this.seenWorkoutSelect = true;
    if (this.active && this.current()?.id === 'workout') return this.complete();
    return this.snapshot();
  }

  current(): TutorialStep | null {
    if (!this.active) return null;
    return TUTORIAL_STEPS[this.index] ?? null;
  }

  snapshot(): TutorialSnapshot {
    return {
      active: this.active,
      skipped: this.skipped,
      completed: this.completed,
      index: this.index,
      step: this.current(),
      total: TUTORIAL_STEPS.length,
    };
  }
}

export function tutorialNeeded(progress: { tutorialDone: boolean; tutorialSkipped: boolean }): boolean {
  return !progress.tutorialDone && !progress.tutorialSkipped;
}
