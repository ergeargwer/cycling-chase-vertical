/** 邏輯解析度：直式 9:16，訓練台前 iPad／手機直放。 */
export const GAME_WIDTH = 540;
export const GAME_HEIGHT = 960;

/**
 * 畫面座標：Phaser 預設 +x 向右、+y 向下。
 * 道路前方＝畫面上方（較小的 y）；騎士固定在下三分之一。
 */
export const RIDER_Y = Math.round(GAME_HEIGHT * 0.72); // 691
export const HORIZON_Y = 148;
export const VANISH_X = GAME_WIDTH / 2;
export const ROAD_NEAR_HALF = 210;
export const ROAD_FAR_HALF = 36;

/** 前方可視最大間距（正規化道路單位，非公尺）。gap=0 與騎士並排。 */
export const MAX_AHEAD_GAP = 1;
/** 後方可視最大間距。 */
export const MAX_BEHIND_GAP = 0.28;

/**
 * 相對位移增益：gap 每秒變化量 = (crowdAnchor − playerRatio) × GAP_RATE。
 * 0.25 的 %FTP 差（80% vs 55%）約 11 秒從地平線接近騎士，事件密度足夠。
 */
export const GAP_RATE = 0.36;

export const DEFAULT_FTP_WATTS = 200;
export const POWER_SMOOTH_TAU_SEC = 0.22;
export const BLE_STALE_MS = 3000;

export const MATCH_HOLD_SEC = 2.0;
export const PASS_GAP = 0.02;
export const DROP_GAP = 0.92;
export const DESPAWN_AHEAD_GAP = 1.12;
export const DESPAWN_BEHIND_GAP = -0.32;
