export type CrowdKind = 'baishatun' | 'marathon' | 'peloton';

export interface CrowdDefinition {
  id: CrowdKind;
  /** 顯示名稱（繁中） */
  name: string;
  /** 互動語氣：護送／配速／咬集團 */
  role: 'escort' | 'pace' | 'draft';
  /**
   * 人群巡航錨在 %FTP，不是絕對時速。
   * 分組起始值：繞境 48%、路跑 55%、集團 64%；須實機校準後回寫。
   */
  anchorRatio: number;
  /** HUD 風味時速，不參與相對位移。 */
  flavorKmh: number;
  spawnGap: number;
  lane: number;
  culturalNote: string;
}

export const CROWD_DEFINITIONS: Record<CrowdKind, CrowdDefinition> = {
  baishatun: {
    id: 'baishatun',
    name: '白沙屯繞境隊伍',
    role: 'escort',
    anchorRatio: 0.48,
    flavorKmh: 4.5,
    spawnGap: 0.78,
    lane: 0,
    culturalNote: '宗教進香，非敵對護送。禁止戲謔、攻擊或當成敵人。',
  },
  marathon: {
    id: 'marathon',
    name: '路跑人群',
    role: 'pace',
    anchorRatio: 0.55,
    flavorKmh: 11,
    spawnGap: 0.86,
    lane: -0.42,
    culturalNote: '城市路跑配速團，可超越或被拉開。',
  },
  peloton: {
    id: 'peloton',
    name: '單車集團',
    role: 'draft',
    anchorRatio: 0.64,
    flavorKmh: 28,
    spawnGap: 0.9,
    lane: 0.38,
    culturalNote: '主集團配速，咬住或超越皆為騎乘互動。',
  },
};

export const CROWD_SPAWN_ORDER: CrowdKind[] = ['marathon', 'baishatun', 'peloton'];

/** 後方集團出現門檻：明顯慢於集團巡航。 */
export const PELOTON_CHASE_RATIO = CROWD_DEFINITIONS.peloton.anchorRatio - 0.12;

export function crowdAnchor(kind: CrowdKind): number {
  return CROWD_DEFINITIONS[kind].anchorRatio;
}

export function formatAnchorPercent(kind: CrowdKind): string {
  return `${Math.round(CROWD_DEFINITIONS[kind].anchorRatio * 100)}%`;
}
