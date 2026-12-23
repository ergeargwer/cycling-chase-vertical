import type { FitnessSimulator } from '../power/FitnessSimulator';
import type { WebBluetoothAdapter } from '../ble/WebBluetoothAdapter';
import type { PowerSource } from '../power/PowerSource';
import { applyA11yToDocument } from '../a11y/applyA11y';
import { zonesForVision, type ColorVision } from '../a11y/zonePalette';
import {
  applyUnlocks,
  evaluateUnlocks,
  mergeLifetime,
  type AchievementId,
  type SessionUnlockContext,
} from '../achievements/achievements';
import { downloadTextFile, exportFilename, historyToCsv, historyToJson } from '../export/rideExport';
import { isTypingTarget, keyboardHelpText, mapKeyboardEvent } from '../input/keyboardMap';
import type { RideSession, SessionSummary } from '../session/RideSession';
import { sessionEndExtras } from '../session/summaryExtras';
import type { SessionStats } from '../progress/SessionProgress';
import type { AudioEngine } from '../audio/AudioEngine';
import { listRoutes, type RouteId } from '../routes/routes';
import type { FontScale, SaveStore, ShakeLevel, ThreeQualityPreset, UserPrefs } from '../storage/SaveStore';
import { sanitizeThreeQuality } from '../three/quality';
import { TutorialDirector, tutorialNeeded } from '../tutorial/TutorialDirector';
import type { RideScene } from '../world/RideScene';
import { WORKOUT_PLANS, type WorkoutId } from '../training/workouts';
import {
  generateFourWeekPlan,
  markPlanDayComplete,
  nextOpenPlanDay,
  type PlanProgress,
} from '../training/periodization';
import { WEATHER_PRESETS, isWeatherId, type WeatherId } from '../weather/windModel';
import { bindBleControls } from './bindBleControls';
import {
  renderAchievementsHtml,
  renderHistoryHtml,
  renderPlanHtml,
  renderSummaryHtml,
  renderUnlocksHtml,
} from './domPanels';

export interface DomControlsApi {
  refreshSummary: (summary: SessionSummary | null) => void;
  setPausedUi: (paused: boolean) => void;
}

export function bindDomControls(opts: {
  simulator: FitnessSimulator;
  power: PowerSource;
  ble: WebBluetoothAdapter;
  session: RideSession;
  audio: AudioEngine;
  store: SaveStore;
  ride: () => RideScene;
  getStats: () => SessionStats;
  onRestart: () => void;
}): DomControlsApi {
  const slider = document.querySelector<HTMLInputElement>('#power-slider');
  const ftpInput = document.querySelector<HTMLInputElement>('#ftp-input');
  const weightInput = document.querySelector<HTMLInputElement>('#weight-input');
  const readout = document.querySelector('#power-readout');
  const pill = document.querySelector('#source-pill');
  const status = document.querySelector('#ble-status');
  const pauseBtn = document.querySelector<HTMLButtonElement>('#pause-btn');
  const endBtn = document.querySelector<HTMLButtonElement>('#end-btn');
  const resumeBtn = document.querySelector<HTMLButtonElement>('#resume-btn');
  const summaryEndBtn = document.querySelector<HTMLButtonElement>('#summary-end-btn');
  const restartBtn = document.querySelector<HTMLButtonElement>('#restart-btn');
  const pauseOverlay = document.querySelector<HTMLElement>('#pause-overlay');
  const summaryOverlay = document.querySelector<HTMLElement>('#summary-overlay');
  const settingsOverlay = document.querySelector<HTMLElement>('#settings-overlay');
  const achievementsOverlay = document.querySelector<HTMLElement>('#achievements-overlay');
  const planOverlay = document.querySelector<HTMLElement>('#plan-overlay');
  const tutorialOverlay = document.querySelector<HTMLElement>('#tutorial-overlay');
  const summaryBody = document.querySelector('#summary-body');
  const unlockBody = document.querySelector('#unlock-body');
  const historyBody = document.querySelector('#history-body');
  const achievementBody = document.querySelector('#achievement-body');
  const achievementProgress = document.querySelector('#achievement-progress');
  const planBody = document.querySelector('#plan-body');
  const help = document.querySelector('#keyboard-help');
  const workoutSelect = document.querySelector<HTMLSelectElement>('#workout-select');
  const routeSelect = document.querySelector<HTMLSelectElement>('#route-select');
  const weatherSelect = document.querySelector<HTMLSelectElement>('#weather-select');
  const ergBtn = document.querySelector<HTMLButtonElement>('#erg-btn');
  const muteBtn = document.querySelector<HTMLButtonElement>('#mute-btn');
  const settingsBtn = document.querySelector<HTMLButtonElement>('#settings-btn');
  const settingsClose = document.querySelector<HTMLButtonElement>('#settings-close');
  const achievementsBtn = document.querySelector<HTMLButtonElement>('#achievements-btn');
  const achievementsClose = document.querySelector<HTMLButtonElement>('#achievements-close');
  const planBtn = document.querySelector<HTMLButtonElement>('#plan-btn');
  const planClose = document.querySelector<HTMLButtonElement>('#plan-close');
  const planGenerateBtn = document.querySelector<HTMLButtonElement>('#plan-generate-btn');
  const planCompleteBtn = document.querySelector<HTMLButtonElement>('#plan-complete-btn');
  const planStartBtn = document.querySelector<HTMLButtonElement>('#plan-start-btn');
  const planDaysSelect = document.querySelector<HTMLSelectElement>('#plan-days-select');
  const shakeSelect = document.querySelector<HTMLSelectElement>('#shake-select');
  const juiceToggle = document.querySelector<HTMLInputElement>('#juice-toggle');
  const muteToggle = document.querySelector<HTMLInputElement>('#mute-toggle');
  const hapticToggle = document.querySelector<HTMLInputElement>('#haptic-toggle');
  const reduceMotionToggle = document.querySelector<HTMLInputElement>('#reduce-motion-toggle');
  const gradeErgToggle = document.querySelector<HTMLInputElement>('#grade-erg-toggle');
  const autoDegradeToggle = document.querySelector<HTMLInputElement>('#auto-degrade-toggle');
  const ghostRaceToggle = document.querySelector<HTMLInputElement>('#ghost-race-toggle');
  const colorVisionSelect = document.querySelector<HTMLSelectElement>('#color-vision-select');
  const fontScaleSelect = document.querySelector<HTMLSelectElement>('#font-scale-select');
  const maxHrInput = document.querySelector<HTMLInputElement>('#max-hr-input');
  const restHrInput = document.querySelector<HTMLInputElement>('#rest-hr-input');
  const threeQualitySelect = document.querySelector<HTMLSelectElement>('#three-quality-select');
  const workoutProgress = document.querySelector<HTMLElement>('#workout-progress');
  const workoutFill = document.querySelector<HTMLElement>('#workout-fill');
  const workoutLabel = document.querySelector('#workout-label');
  const routeFill = document.querySelector<HTMLElement>('#route-fill');
  const routeLabel = document.querySelector('#route-label');
  const ghostLabel = document.querySelector('#ghost-label');
  const zoneLegend = document.querySelector('#zone-legend');
  const exportJsonBtn = document.querySelector<HTMLButtonElement>('#export-json-btn');
  const exportCsvBtn = document.querySelector<HTMLButtonElement>('#export-csv-btn');
  const tutorialTitle = document.querySelector('#tutorial-title');
  const tutorialBody = document.querySelector('#tutorial-body');
  const tutorialHint = document.querySelector('#tutorial-hint');
  const tutorialStep = document.querySelector('#tutorial-step');
  const tutorialNext = document.querySelector<HTMLButtonElement>('#tutorial-next');
  const tutorialSkip = document.querySelector<HTMLButtonElement>('#tutorial-skip');

  const tutorial = new TutorialDirector();
  const save = opts.store.load();
  if (ftpInput) ftpInput.value = String(save.ftpWatts);
  if (weightInput) weightInput.value = String(save.weightKg);
  if (shakeSelect) shakeSelect.value = save.prefs.shake;
  if (juiceToggle) juiceToggle.checked = save.prefs.juiceEnabled;
  if (muteToggle) muteToggle.checked = save.prefs.muted;
  if (hapticToggle) hapticToggle.checked = save.prefs.hapticEnabled;
  if (reduceMotionToggle) reduceMotionToggle.checked = save.prefs.reduceMotion;
  if (gradeErgToggle) gradeErgToggle.checked = save.prefs.gradeErg;
  if (autoDegradeToggle) autoDegradeToggle.checked = save.prefs.autoDegrade;
  if (ghostRaceToggle) ghostRaceToggle.checked = save.prefs.ghostRace;
  if (colorVisionSelect) colorVisionSelect.value = save.prefs.colorVision;
  if (fontScaleSelect) fontScaleSelect.value = save.prefs.fontScale;
  if (maxHrInput) maxHrInput.value = String(save.prefs.maxHr);
  if (restHrInput) restHrInput.value = String(save.prefs.restHr);
  if (threeQualitySelect) threeQualitySelect.value = save.prefs.threeQuality;
  if (planDaysSelect && save.plan) planDaysSelect.value = String(save.plan.plan.daysPerWeek);
  if (help) help.textContent = keyboardHelpText();

  if (workoutSelect) {
    workoutSelect.innerHTML =
      `<option value="">自由騎</option>` +
      WORKOUT_PLANS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  }
  if (routeSelect) {
    routeSelect.innerHTML = listRoutes()
      .map((r) => `<option value="${r.id}">${r.name}</option>`)
      .join('');
    routeSelect.value = save.prefs.routeId;
  }
  if (weatherSelect) {
    weatherSelect.innerHTML = WEATHER_PRESETS.map((w) => `<option value="${w.id}">${w.name}</option>`).join('');
    weatherSelect.value = save.prefs.weatherId;
  }

  const readPrefs = (): UserPrefs => {
    const current = opts.store.load().prefs;
    return {
      muted: opts.audio.muted,
      shake: (shakeSelect?.value as ShakeLevel) || current.shake,
      juiceEnabled: juiceToggle?.checked !== false,
      defaultErg: opts.ride()?.erg.mode === 'erg',
      hapticEnabled: hapticToggle?.checked !== false,
      colorVision: (colorVisionSelect?.value as ColorVision) || current.colorVision,
      fontScale: (fontScaleSelect?.value as FontScale) || current.fontScale,
      reduceMotion: Boolean(reduceMotionToggle?.checked),
      autoDegrade: autoDegradeToggle?.checked !== false,
      gradeErg: gradeErgToggle?.checked !== false,
      routeId: (routeSelect?.value as RouteId) || current.routeId,
      weatherId: isWeatherId(weatherSelect?.value) ? weatherSelect!.value : current.weatherId,
      ghostRace: ghostRaceToggle?.checked !== false,
      maxHr: Number(maxHrInput?.value) || current.maxHr,
      restHr: Number(restHrInput?.value) || current.restHr,
      threeQuality: sanitizeThreeQuality(threeQualitySelect?.value ?? current.threeQuality) as ThreeQualityPreset,
    };
  };

  const persist = () => {
    const prefs = readPrefs();
    opts.store.update({
      ftpWatts: opts.simulator.ftpWatts,
      weightKg: Number(weightInput?.value) || 70,
      prefs,
    });
    applyA11yToDocument(prefs);
    renderZoneLegend(prefs.colorVision);
    opts.ride()?.applySavedPrefs();
  };

  const renderZoneLegend = (vision: ColorVision) => {
    if (!zoneLegend) return;
    zoneLegend.innerHTML = zonesForVision(vision)
      .map((z) => `<span class="zone-chip"><i style="background:${z.color}"></i>${z.id} ${z.name}</span>`)
      .join('');
  };

  const renderTutorial = () => {
    const snap = tutorial.snapshot();
    if (!tutorialOverlay) return;
    if (!snap.active || !snap.step) {
      tutorialOverlay.hidden = true;
      return;
    }
    tutorialOverlay.hidden = false;
    if (tutorialStep) tutorialStep.textContent = `步驟 ${snap.index + 1} / ${snap.total}`;
    if (tutorialTitle) tutorialTitle.textContent = snap.step.title;
    if (tutorialBody) tutorialBody.textContent = snap.step.body;
    if (tutorialHint) tutorialHint.textContent = snap.step.hint;
    if (tutorialNext) tutorialNext.textContent = snap.step.id === 'workout' ? '完成引導' : '下一步';
  };

  const finishTutorial = (skipped: boolean) => {
    const current = opts.store.load();
    opts.store.saveProgress({
      ...current.progress,
      tutorialDone: true,
      tutorialSkipped: skipped,
    });
    renderTutorial();
  };

  const renderAchievements = () => {
    const html = renderAchievementsHtml(opts.store.load().progress);
    if (achievementProgress) achievementProgress.textContent = html.progressText;
    if (achievementBody) achievementBody.innerHTML = html.body;
  };

  const renderPlan = () => {
    if (planBody) planBody.innerHTML = renderPlanHtml(opts.store.load().plan);
  };

  const syncReadout = () => {
    const snap = opts.simulator.snapshot();
    const ratio = snap.ftpWatts > 0 ? snap.powerWatts / snap.ftpWatts : 0;
    if (slider) slider.value = String(Math.round(snap.powerWatts));
    if (readout) readout.textContent = `${Math.round(snap.powerWatts)} W · ${Math.round(ratio * 100)}%`;
  };

  const setStatus = (text: string) => {
    if (status) status.textContent = text;
  };

  const syncModeButtons = () => {
    const ride = opts.ride();
    const erg = ride?.erg.mode === 'erg';
    if (ergBtn) ergBtn.textContent = erg ? 'ERG 模式' : '自由模式';
    if (muteBtn) muteBtn.textContent = opts.audio.muted ? '已靜音' : '音效開';
  };

  const showPause = (paused: boolean) => {
    if (pauseOverlay) pauseOverlay.hidden = !paused;
    if (pauseBtn) pauseBtn.textContent = paused ? '繼續' : '暫停';
    if (endBtn) endBtn.disabled = opts.session.showingSummary;
  };

  const renderHistory = () => {
    if (historyBody) historyBody.innerHTML = renderHistoryHtml(opts.store.load().history);
  };

  const renderUnlocks = (ids: AchievementId[]) => {
    if (unlockBody) unlockBody.innerHTML = renderUnlocksHtml(ids);
  };

  const renderSummary = (summary: SessionSummary | null) => {
    if (!summaryOverlay) return;
    if (!summary) {
      summaryOverlay.hidden = true;
      return;
    }
    summaryOverlay.hidden = false;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (settingsOverlay) settingsOverlay.hidden = true;
    if (achievementsOverlay) achievementsOverlay.hidden = true;
    if (planOverlay) planOverlay.hidden = true;
    if (summaryBody) {
      const ride = opts.ride();
      const extra: string[] = [];
      if (ride?.lastGhostSaved) extra.push('已更新本路線最佳幽靈');
      const dec = ride?.decouple.snapshot();
      if (dec?.ready) extra.push(`功率心率脫鉤 ${dec.decouplingPct.toFixed(1)}% · ${dec.label}`);
      summaryBody.innerHTML = renderSummaryHtml(summary, opts.store.load().prefs.colorVision, extra);
    }
  };

  const settleAchievements = (summary: SessionSummary): AchievementId[] => {
    const ride = opts.ride();
    const routeSnap = ride?.route.snapshot();
    const session: SessionUnlockContext = {
      elapsedSec: summary.elapsedSec,
      distanceKm: summary.distanceKm,
      tss: summary.tss,
      overtakes: summary.overtakes,
      drafts: summary.drafts,
      escorts: summary.escorts,
      catchups: summary.catchups,
      maxCombo: ride?.maxComboThisRide ?? 0,
      workoutCompleted: Boolean(ride?.intervals.completed),
      workoutName: summary.workoutName,
      compliance: summary.compliance,
      sprinted: Boolean(ride?.sprintedThisRide),
      routeId: routeSnap?.routeId ?? opts.store.load().prefs.routeId,
      routeCompleted: Boolean(routeSnap?.completedOnce),
    };
    const current = opts.store.load();
    const merged = mergeLifetime(current.progress, session);
    const unlocked = evaluateUnlocks(merged, session);
    const next = applyUnlocks(merged, unlocked);
    opts.store.saveProgress(next);
    return unlocked;
  };

  const maybeCompletePlanDay = (workoutName: string, compliance: number) => {
    const current = opts.store.load().plan;
    if (!current) return;
    const next = nextOpenPlanDay(current);
    if (!next || !next.workoutId) return;
    const planWorkout = WORKOUT_PLANS.find((p) => p.id === next.workoutId);
    if (!planWorkout || planWorkout.name !== workoutName) return;
    if (compliance < 0.6) return;
    opts.store.savePlan(markPlanDayComplete(current, next.id));
  };

  const endSession = () => {
    const stats = opts.getStats();
    const ride = opts.ride();
    const summary = opts.session.end(
      stats,
      opts.simulator.ftpWatts,
      sessionEndExtras(ride, opts.simulator.ftpWatts, stats.avgWatts),
    );
    if (summary) {
      ride?.persistBestGhost();
      const routeSnap = ride?.route.snapshot();
      opts.store.pushHistory({
        at: Date.now(),
        elapsedSec: summary.elapsedSec,
        distanceKm: summary.distanceKm,
        avgWatts: summary.avgWatts,
        maxWatts: summary.peakWatts,
        npWatts: summary.npWatts,
        intensityFactor: summary.intensityFactor,
        tss: summary.tss,
        caloriesKcal: summary.caloriesKcal,
        ftpWatts: summary.ftpWatts,
        workoutName: summary.workoutName,
        compliance: summary.compliance,
        routeId: routeSnap?.routeId,
        routeName: routeSnap?.routeName,
      });
      maybeCompletePlanDay(summary.workoutName, summary.compliance);
      renderUnlocks(settleAchievements(summary));
    }
    renderSummary(summary);
    renderHistory();
    showPause(false);
  };

  const restartSession = () => {
    if (!opts.session.showingSummary && !opts.session.paused) return;
    opts.session.restart();
    opts.onRestart();
    renderSummary(null);
    showPause(false);
  };

  const unlockAudio = () => {
    opts.audio.unlock();
  };

  const toggleMute = () => {
    opts.audio.setMuted(!opts.audio.muted);
    if (muteToggle) muteToggle.checked = opts.audio.muted;
    persist();
    syncModeButtons();
  };

  const toggleErg = () => {
    const ride = opts.ride();
    if (!ride) return;
    const next = ride.erg.mode === 'erg' ? 'free' : 'erg';
    ride.setTrainerMode(next);
    persist();
    syncModeButtons();
    setStatus(next === 'erg' ? 'ERG：目標功率會寫入模擬器；BLE Set Target Power 已預留。坡度模式可在設定開關。' : '自由模式：自行踩目標帶。');
  };

  const refreshWorkoutUi = () => {
    const ride = opts.ride();
    if (!ride || !workoutProgress || !workoutFill || !workoutLabel) return;
    const snap = ride.lastInterval;
    if (!snap.active) {
      workoutProgress.hidden = true;
      return;
    }
    workoutProgress.hidden = false;
    workoutFill.style.width = `${Math.round(snap.progress * 100)}%`;
    workoutLabel.textContent = `${snap.planName} · ${snap.segmentName} · ${Math.round(snap.lowRatio * 100)}–${Math.round(snap.highRatio * 100)}% · 達成 ${Math.round(snap.compliance * 100)}%`;
  };

  const refreshRouteUi = () => {
    const ride = opts.ride();
    if (!ride || !routeFill || !routeLabel) return;
    const snap = ride.route.snapshot();
    routeFill.style.width = `${Math.round(snap.progress * 100)}%`;
    routeLabel.textContent = `${snap.routeName} · ${snap.landmarkName} · 坡度 ${snap.gradeLabel} · ${snap.kmOnLap.toFixed(2)} / ${snap.lengthKm.toFixed(1)} km · 剩 ${snap.remainKm.toFixed(2)} km`;
  };

  const refreshGhostUi = () => {
    const ride = opts.ride();
    if (!ghostLabel || !ride) return;
    const ghost = ride.activeGhost;
    if (!ghost) {
      ghostLabel.textContent = '幽靈：尚無最佳騎乘。騎完一節後若成績更好會自動存檔。';
      return;
    }
    ghostLabel.textContent = `幽靈 ${ghost.distanceKm.toFixed(2)} km · NP ${Math.round(ghost.npWatts)} W · ${ride.ghostRace ? '競速中' : '僅存檔未競速'}`;
  };

  slider?.addEventListener('input', () => {
    unlockAudio();
    opts.simulator.setWatts(Number(slider.value));
    syncReadout();
    if (tutorial.snapshot().step?.id === 'power') {
      tutorial.notePowerChanged();
      if (!tutorial.active) finishTutorial(false);
      else renderTutorial();
    }
  });

  ftpInput?.addEventListener('change', () => {
    opts.simulator.setFtp(Number(ftpInput.value) || 200);
    opts.power.setFtp(opts.simulator.ftpWatts);
    persist();
    syncReadout();
  });

  weightInput?.addEventListener('change', persist);
  maxHrInput?.addEventListener('change', persist);
  restHrInput?.addEventListener('change', persist);
  threeQualitySelect?.addEventListener('change', persist);

  document.querySelectorAll<HTMLButtonElement>('.presets button').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudio();
      const ratio = Number(btn.dataset.ratio);
      opts.simulator.setRatio(ratio);
      syncReadout();
      if (tutorial.snapshot().step?.id === 'power') {
        tutorial.notePowerChanged();
        renderTutorial();
      }
    });
  });

  workoutSelect?.addEventListener('change', () => {
    unlockAudio();
    const id = workoutSelect.value as WorkoutId | '';
    opts.ride()?.startWorkout(id === '' ? null : id);
    refreshWorkoutUi();
    if (tutorial.snapshot().step?.id === 'workout') {
      tutorial.noteWorkoutSelect();
      finishTutorial(false);
    }
  });

  routeSelect?.addEventListener('change', () => {
    unlockAudio();
    const id = routeSelect.value as RouteId;
    opts.ride()?.setRoute(id);
    persist();
    refreshRouteUi();
    refreshGhostUi();
    setStatus(`已切換路線：${routeSelect.selectedOptions[0]?.text ?? id}`);
  });

  weatherSelect?.addEventListener('change', () => {
    const id = weatherSelect.value as WeatherId;
    opts.ride()?.setWeather(id);
    persist();
    const preset = WEATHER_PRESETS.find((w) => w.id === id);
    setStatus(preset ? `${preset.name}：${preset.summary}` : '已切換天氣');
  });

  ergBtn?.addEventListener('click', () => {
    unlockAudio();
    toggleErg();
  });
  muteBtn?.addEventListener('click', () => {
    unlockAudio();
    toggleMute();
  });
  settingsBtn?.addEventListener('click', () => {
    unlockAudio();
    if (settingsOverlay) settingsOverlay.hidden = false;
    renderHistory();
  });
  settingsClose?.addEventListener('click', () => {
    persist();
    if (settingsOverlay) settingsOverlay.hidden = true;
  });
  achievementsBtn?.addEventListener('click', () => {
    unlockAudio();
    renderAchievements();
    if (achievementsOverlay) achievementsOverlay.hidden = false;
  });
  achievementsClose?.addEventListener('click', () => {
    if (achievementsOverlay) achievementsOverlay.hidden = true;
  });
  planBtn?.addEventListener('click', () => {
    unlockAudio();
    renderPlan();
    if (planOverlay) planOverlay.hidden = false;
  });
  planClose?.addEventListener('click', () => {
    if (planOverlay) planOverlay.hidden = true;
  });
  planGenerateBtn?.addEventListener('click', () => {
    const days = Number(planDaysSelect?.value) || 3;
    const progress: PlanProgress = {
      plan: generateFourWeekPlan(opts.simulator.ftpWatts, days),
      completedIds: [],
    };
    opts.store.savePlan(progress);
    renderPlan();
    setStatus(`已產生四周計畫：FTP ${opts.simulator.ftpWatts} W、每週 ${progress.plan.daysPerWeek} 天`);
  });
  planCompleteBtn?.addEventListener('click', () => {
    const current = opts.store.load().plan;
    if (!current) return;
    const next = nextOpenPlanDay(current);
    if (!next) return;
    opts.store.savePlan(markPlanDayComplete(current, next.id));
    renderPlan();
  });
  planStartBtn?.addEventListener('click', () => {
    const current = opts.store.load().plan;
    const next = current ? nextOpenPlanDay(current) : null;
    if (!next?.workoutId) return;
    if (workoutSelect) workoutSelect.value = next.workoutId;
    opts.ride()?.startWorkout(next.workoutId);
    refreshWorkoutUi();
    if (planOverlay) planOverlay.hidden = true;
    setStatus(`已載入計畫課表：${next.title}`);
  });

  shakeSelect?.addEventListener('change', persist);
  juiceToggle?.addEventListener('change', persist);
  hapticToggle?.addEventListener('change', persist);
  reduceMotionToggle?.addEventListener('change', persist);
  gradeErgToggle?.addEventListener('change', persist);
  autoDegradeToggle?.addEventListener('change', persist);
  ghostRaceToggle?.addEventListener('change', persist);
  colorVisionSelect?.addEventListener('change', persist);
  fontScaleSelect?.addEventListener('change', persist);
  muteToggle?.addEventListener('change', () => {
    opts.audio.setMuted(muteToggle.checked);
    persist();
    syncModeButtons();
  });

  exportJsonBtn?.addEventListener('click', () => {
    const history = opts.store.load().history;
    downloadTextFile(exportFilename('json'), historyToJson(history), 'application/json');
  });
  exportCsvBtn?.addEventListener('click', () => {
    const history = opts.store.load().history;
    downloadTextFile(exportFilename('csv'), historyToCsv(history), 'text/csv;charset=utf-8');
  });

  tutorialNext?.addEventListener('click', () => {
    const snap = tutorial.next();
    if (!snap.active) finishTutorial(false);
    else renderTutorial();
  });
  tutorialSkip?.addEventListener('click', () => {
    tutorial.skip();
    finishTutorial(true);
  });

  pauseBtn?.addEventListener('click', () => {
    opts.session.togglePause();
    showPause(opts.session.paused);
  });
  resumeBtn?.addEventListener('click', () => {
    opts.session.resume();
    showPause(false);
  });
  endBtn?.addEventListener('click', () => endSession());
  summaryEndBtn?.addEventListener('click', () => endSession());
  restartBtn?.addEventListener('click', () => restartSession());

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    if (isTypingTarget(ev.target)) return;
    const action = mapKeyboardEvent(ev.code);
    if (!action) return;
    if (action.type === 'togglePause' || action.type === 'pause' || action.type === 'endSession') {
      ev.preventDefault();
    }
    unlockAudio();
    if (action.type === 'toggleMute') {
      toggleMute();
      return;
    }
    if (action.type === 'toggleErg') {
      toggleErg();
      return;
    }
    if (opts.session.showingSummary) {
      if (action.type === 'restartSession') restartSession();
      return;
    }
    if (action.type === 'nudgeWatts') {
      opts.simulator.nudgeWatts(action.delta);
      syncReadout();
    } else if (action.type === 'setRatio') {
      opts.simulator.setRatio(action.ratio);
      syncReadout();
      if (tutorial.snapshot().step?.id === 'power') {
        tutorial.notePowerChanged();
        renderTutorial();
      }
    } else if (action.type === 'togglePause') {
      opts.session.togglePause();
      showPause(opts.session.paused);
    } else if (action.type === 'pause') {
      opts.session.pause();
      showPause(opts.session.paused);
    } else if (action.type === 'endSession') {
      endSession();
    }
  });

  bindBleControls({
    ble: opts.ble,
    power: opts.power,
    ride: opts.ride,
    unlockAudio,
    setStatus,
    pill,
  });

  window.setInterval(() => {
    refreshWorkoutUi();
    refreshRouteUi();
    refreshGhostUi();
    syncReadout();
    const ride = opts.ride();
    if (tutorial.active && tutorial.snapshot().step?.id === 'overtake' && (ride?.progress.overtakes ?? 0) > 0) {
      tutorial.noteOvertake();
      renderTutorial();
    }
  }, 250);

  applyA11yToDocument(save.prefs);
  renderZoneLegend(save.prefs.colorVision);
  if (tutorialNeeded(save.progress)) {
    tutorial.startIfNeeded(false);
  }
  renderTutorial();
  syncReadout();
  showPause(false);
  renderSummary(null);
  renderHistory();
  renderPlan();
  syncModeButtons();
  refreshWorkoutUi();
  refreshRouteUi();
  refreshGhostUi();

  return {
    refreshSummary: renderSummary,
    setPausedUi: showPause,
  };
}
