# 技術架構 — Cycling Chase Vertical

版本：v0.6（2026-12-23）  
執行：Vite + TypeScript + Phaser 4，瀏覽器單頁。  
文件與程式必須一致；若改公式或模組，先改測試再改此文件。

---

## 1. 引擎選型：Phaser，不用 PixiJS

評估維度：直式 9:16、sprite atlas、60 fps、與 Web Bluetooth 共存。v3 使用 PixiJS，**不構成**本專案必須沿用的理由。

| 維度 | Phaser 4 | PixiJS 8 |
|---|---|---|
| 直式縮放 | 內建 Scale Manager：`FIT` + `CENTER_BOTH`，邏輯解析度固定 540×960 | 要自寫 resize、letterbox、解析度策略 |
| Sprite atlas | `this.load.atlas(png, json)`、動畫時間軸、pivot／origin 是一等公民；後續正式素材可直接接 | 能載 atlas，但動畫、場景、輸入要自組 |
| 60 fps | 本原型物件量極低（道路 Graphics＋少數人群＋HUD 文字），Phaser 與 Pixi 都夠；瓶頸不在引擎 | 渲染較輕，但本專案省下的不是這點重量 |
| Web Bluetooth | 引擎不碰 GATT。BLE 在獨立模組，於 `requestDevice` 使用者手勢中呼叫 | 同樣不衝突 |
| 原型完整度 | Scene、camera shake、文字、Graphics placeholder 一次到位 | 要重做遊戲骨架，延誤可玩驗證 |

**結論：選 Phaser 4.3。** 直式用 Scale.FIT 鎖 9:16；atlas 介面與 CHARACTER-QUALITY-STANDARD 的 PNG+JSON 交付對齊；BLE 與渲染分層，互不阻塞。PixiJS 較適合已有自研場景圖的 v3，不適合這個要快速驗證直式相對位移的新專案。

未選用物理引擎。相對位移是一維 gap 積分，Arcade／Matter 幫不上忙，還會引入多餘碰撞符號。

---

## 2. 模組劃分

```
index.html + src/style.css     直式外框、功率滑桿、課表、設定、結算（DOM）
src/main.ts                    啟動：manifest → 存檔 → PowerSource → Audio → DOM → Phaser
src/config/                    解析度、投影常數、三組人群定義（分組巡航 %FTP）
src/power/ftpAnchor.ts         %FTP 公式（純函式，單元測試鎖方向）
src/power/PowerResponse.ts     延遲 + 一階平滑
src/power/powerZones.ts        Z1–Z7
src/power/SprintDetector.ts    衝刺
src/power/PowerSource.ts       模擬／BLE 多工、反應曲線、區間、過期回退
src/power/FitnessSimulator.ts  滑桿與鍵盤目標瓦數
src/training/workouts.ts       預設課表
src/training/IntervalEngine.ts 課表進度、目標帶、達成率
src/training/ErgController.ts  ERG／自由；預留 Set Target Power
src/metrics/TrainingMetrics.ts NP、IF、TSS、區間時間、卡路里
src/storage/SaveStore.ts       localStorage：FTP、體重、偏好、最近 10 次
src/ble/parsers.ts             Indoor Bike / Cycling Power / CP 回應
src/ble/ftmsControlPoint.ts    opcode 編碼、Reset 後重取控制權、Set Target Power
src/ble/commandQueue.ts        Control Point 寫入序列化
src/ble/errors.ts              連線／中斷錯誤轉繁中說明
src/ble/WebBluetoothAdapter.ts GATT 連線、訂閱、控制點、setTargetPower
src/input/keyboardMap.ts       鍵盤對照（功率、暫停、摘要、靜音、ERG）
src/session/RideSession.ts     riding／paused／summary 狀態機
src/crowds/CrowdSimulation.ts  生成、分組 gap 積分、事件、吸入查詢（不依賴 Phaser）
src/world/projection.ts        gap → 畫面 x/y/scale（唯一投影）
src/world/RideScene.ts         繪製、HUD、juice、課表 tick、音效
src/world/drawPlaceholders.ts  程式 placeholder
src/events/PassDetector.ts     超越／被超／掉隊／同行／吸入／追趕
src/events/DraftingModel.ts    集團吸入節省
src/events/EventQueue.ts       冷卻與呈現佇列
src/events/JuiceDirector.ts    橫幅、閃光、分級震動
src/juice/JuiceFx.ts           速度線強度、combo、里程碑、震動規格
src/audio/audioCues.ts         事件 cue 與 BGM 層
src/audio/AudioEngine.ts       Web Audio placeholder
src/progress/SessionProgress.ts
src/routes/routes.ts           四條台灣路線、坡度剖面、地標、色盤
src/routes/gradePhysics.ts     坡度係數、ERG 坡度目標
src/routes/RouteTracker.ts     里程、坡度、完成一圈
src/achievements/achievements.ts 成就定義、生涯合併、解鎖判定
src/tutorial/TutorialDirector.ts 首次三步引導
src/a11y/                      色盲區間色、字體／減少動態、震動
src/perf/ObjectPool.ts         物件池
src/perf/FrameRateMonitor.ts   幀率 EMA 與 juice 自動降級
src/export/rideExport.ts       歷史 JSON／CSV
src/world/drawRouteScenery.ts  路線 placeholder 場景
src/assets/AssetCatalog.ts     atlas manifest 介面
src/assets/CrowdVisual.ts      placeholder 替換：atlas 失敗則回退
src/ui/DomControls.ts          控制列、設定、結算、歷史、計畫、BLE／心率按鈕
src/ui/domPanels.ts            結算／成就／計畫 HTML
src/ghost/GhostRide.ts         幽靈錄製、內插、最佳騎乘判定
src/training/periodization.ts  四周計畫產生與進度
src/heart/heartRate.ts         心率區間、模擬延遲、功率心率脫鉤
src/weather/windModel.ts       風阻係數與事件後綴
src/world/rideHud.ts           HUD 文字組裝
src/errors/errorBoundary.ts    未捕捉錯誤與啟動失敗畫面
src/three/                     可選 3D 後追模式（`?mode=3d`）；2D 預設不變
src/three/workoutHud.ts        3D 課表目標帶／倒數／達成率
src/three/crowdMotion.ts       繞境擺動、路跑彈跳、集團輪替
src/three/dayCycle.ts          依騎乘時間的日夜光色
src/three/gradeVisual.ts       路線坡度 → 道路俯仰
src/three/streetProps.ts       招牌、停放車輛、行道樹、電線桿
src/three/cameraJuice.ts       超越微震、速度 FOV、衝刺速度線預算
src/three/buildingLoad.ts      街屋逐件載入、進度、失敗改盒體
src/three/proceduralBuilding.ts 程序化盒體街屋 fallback
src/three/quality.ts           3D 畫質高／中／低
src/session/summaryExtras.ts   2D／3D 共用結算 NP／TSS／區間
src/tests/                     Vitest
```

依賴方向：`RideScene` 可讀模擬與投影；`ftpAnchor`／`CrowdSimulation`／`parsers`／`TrainingMetrics`／`IntervalEngine` 不得 import Phaser。這樣公式能在 Node 裡跑。

Phaser `Scene` 已占用 `events` 名稱，場景內事件佇列欄位命名為 `eventQueue`。

---

## 3. 座標系與相對位移

Phaser 畫面：+x 右、+y 下。  
道路前方 = 畫面上方 = 較小的 y。  
騎士固定 `(VANISH_X, RIDER_Y)`，`RIDER_Y = 0.72 × 960`。

**禁止**在 Scene 裡手寫第二套 `y = f(gap)`。一律 `projectGapToScreen(gap, lane)`。

積分：

```
gap ← gap + (crowd.anchorRatio − playerRatio) × GAP_RATE × dt
# 繞境 0.48、路跑 0.55、集團 0.64
# playerRatio 來自平滑後的實際 %FTP，不含吸入等效
# 有坡度時改用 gradeAdjustedPlayerRatio / gradeAdjustedAnchor；gradePct=0 時與上式相同
# 有風時再乘 riderWindFactor / crowdWindFactor；headwindMs=0 時係數為 1
```

- 80% vs 55%：gap 下降，投影後 y 上升（人群往下靠近）。
- 40% vs 55%：gap 上升，y 下降（人群退向地平線）。
- 55%：gap 不變。

`window.__rideDebug` 每幀提供 gap、y、區間、課表與 metrics，供實機核對方向。`PowerSource.update(0)` 不推進反應曲線或衝刺窗。

道路捲動用 `displayKmh`，與相對 gap 分離：同速時人看起來仍在前進，但人群不靠近也不遠離。

---

## 4. BLE FTMS 設計

### 4.1 讀取

優先順序：

1. Fitness Machine Service `0x1826` → Indoor Bike Data `0x2AD2`
2. 否則 Cycling Power `0x1818` → Measurement `0x2A63`

解析要點：

- Indoor Bike Data flags **bit 0 反相**：0 表示 Instantaneous Speed 存在。
- 功率欄位不存在則丟棄該包，不把缺值當成 0 W 寫進遊戲（避免人群突然被拉開）。
- 缺欄位在 parser 層保持 `undefined`。

新鮮度：3 秒無樣本 → 回退模擬。模擬在 BLE 新鮮時不覆寫裝置瓦數。

意外斷線（`gattserverdisconnected`）：adapter 清掉 GATT 狀態、通知 UI、呼叫 disconnect handler。`PowerSource.clearBle()` 立刻改回模擬，不必等 3 秒逾時。使用者取消 `requestDevice`、GATT 失敗、找不到特性，皆轉成繁中狀態列文字，遊戲繼續用模擬功率。

### 4.2 Control Point（0x2AD9）

連上 FTMS 且裝置暴露控制點時：

1. `startNotifications` 聽 indication（opcode 0x80）。
2. 序列送出 `Request Control (0x00)`、`Start/Resume (0x07)`。

三條硬規則：

**Control Point 不等 ack。**  
`writeValueWithResponse` 完成只代表 GATT 寫入結束。遊戲與佇列**不**等待 0x80 indication 才進行下一幀或解除 UI。Indication 只做記錄；若 result = Control Not Permitted (0x05)，再排一次 Request Control。

**指令序列化。**  
`SerialCommandQueue` 保證同一時間只有一筆寫入，寫完再隔約 80 ms 送下一筆。禁止並行 `writeValue`。Reset、Request Control、Start、Set Target Power 都走同一條佇列。

**Reset 重新 Request Control。**  
FTMS Reset (0x01) 會清掉控制權。`resetTrainer()` 送出 Reset 後，立刻把 `commandsAfterReset()`（Request Control + Start/Resume）排入佇列。不得在 Reset 之後直接 Set Target Power。

ERG：`WebBluetoothAdapter.setTargetPower(watts)` 在有控制點時排入 `0x05`。無控制點回傳 false。Cycling Power only 的功率計沒有控制點：只訂閱測量，不寫入。

`requestDevice` 必須在按鈕 click 手勢裡呼叫。

本環境無實體訓練台，硬體流程列為未驗證；parser、佇列、Reset 序列、Set Target Power 編碼有單元測試。

---

## 5. 資產管線介面

正式管線：Banana v3 定裝圖 → 首幀影片 → 抽幀 → 去背 → atlas（PNG+JSON）。

執行期：

1. `loadAssetManifest('./assets/manifest.json')`
2. `resolveAssetMode(manifest, kind)` → `placeholder` 或 `atlas`
3. `resolveCrowdVisual`：即使 flag 為 atlas，貼圖不存在仍回退 `placeholder`
4. `available === true` 時 `RideScene.preload` 呼叫 `this.load.atlas`
5. 目前三組皆 `available: false`，只畫 placeholder，並在畫面上標 `PLACEHOLDER`

遠近縮放只乘 `projectGapToScreen` 的 `pose.scale` 與 manifest `displayScaleAtRider`。直式背面規格見 `docs/ASSET-PIPELINE-VERTICAL.md`。後續只要放入 atlas、改 flag，不必改功率或 gap 公式。不可未改投影就把 v3 側視圖硬貼上。

---

## 6. 測試策略

| 層級 | 工具 | 內容 |
|---|---|---|
| 公式 | Vitest | 同 %FTP 不同瓦數、55/80/40 方向、顯示時速 |
| 反應曲線 | Vitest | 延遲、平滑收斂、Z1–Z7、衝刺 |
| 投影符號 | Vitest | gap 下降 ⇒ y 上升 |
| 模擬積分 | Vitest | CrowdSimulation 在 80/40/55% 的 gap 與 y；分組巡航同速 |
| 事件 | Vitest | 超越、被超越、同行、吸入、追趕、佇列冷卻；繞境文案 |
| 課表／ERG | Vitest | 預設課表、達成率、ERG 寫入與 BLE payload 預留 |
| 數據／存檔 | Vitest | NP、IF、TSS、區間、歷史 10 筆、壞資料回退 |
| Juice／音效 | Vitest | 震動關閉、combo、里程碑、cue 對照、BGM 層 |
| 路線／坡度 | Vitest | 四路線、內插、平路同速、爬坡拉開、ERG 坡度瓦數 |
| 成就／教學 | Vitest | ≥12 項、解鎖不重複、存檔、三步引導與跳過 |
| 無障礙／效能／匯出 | Vitest | 色盲色、字體、震動開關、物件池、低幀率降級、CSV／JSON |
| 單節狀態 | Vitest | 暫停凍結、摘要、重開 |
| 資產介面 | Vitest | placeholder 回退、遠近 scale |
| BLE 純函式 | Vitest | IBD bit0、功率、CP 回應、Reset 序列、佇列不重疊、斷線錯誤對照、HR 0x2A37 |
| 幽靈／計畫／心率／風 | Vitest | 錄製內插、最佳存檔、四周階段、HR 區間與脫鉤、逆風拉開 |
| 3D 模式 | Vitest | `?mode=3d` 入口、%FTP 世界速度、gap→Z 符號、街屋池回收、後追相機、pixelRatio 上限、課表 HUD、人群動態、日夜、坡度俯仰、相機 juice、載入 fallback、畫質檔位、結算 NP／TSS／區間 |
| 建置 | `tsc --noEmit` + `vite build` | 型別與打包 |
| 手動 | dev server | 直式畫面、滑桿改變人群方向、課表與設定 |

指令：`npm test`、`npm run build`、`npm run dev`。

不在 CI 假裝已通過實機 BLE。硬體清單見 README 已知限制。

---

## 7. 執行期資料流

```
滑桿/鍵盤 ──► FitnessSimulator ──┐
                                 ├─► PowerSource（延遲＋平滑）─► ftpRatio / Z / 衝刺
BLE notify ─► parsers ─► ingest ─┘         │
                                           ▼
                                 IntervalEngine ─► ERG? ─► 模擬瓦數 / BLE 0x05
                                           │
                                 CrowdSimulation.update（暫停時凍結）
                                           │
                          EventQueue 冷卻 ─► Juice + Audio cue
                                           │
                          projection + RideScene.draw（速度線、HUD）
                                           │
                          TrainingMetrics（NP/IF/TSS）
                                           │
                          RouteTracker（坡度、里程、場景）
                                           │
                          風阻 ─► 有效 %FTP／顯示時速
                                           │
                          心率 ─► 區間、脫鉤     幽靈錄製／競速
                                           │
                          結束本節 ─► 結算報告 ─► SaveStore 歷史／幽靈／計畫
                                           │
                          成就判定 ─► 生涯進度     可匯出 JSON／CSV
```

DOM 控制列在 canvas 外，避免 Scale.FIT 把滑桿縮進 9:16 畫面裡難以點擊。
