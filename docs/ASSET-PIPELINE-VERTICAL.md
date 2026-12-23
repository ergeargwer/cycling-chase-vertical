# 直式後追資產管線規格 — ASSET-PIPELINE-VERTICAL

版本：v0.2（2026-12-23）  
適用：本專案直式 9:16 後追道路。  
對照（唯讀，不修改）：`cycling-chase-game-v3/docs/ART-BIBLE.md`、`CHARACTER-QUALITY-STANDARD.md`、各角色 animation-spec。

本文件把 v3 已驗證的 AI 管線——**Banana v3 定裝圖 → 首幀影片生成 → 抽幀 → 去背 → atlas**——改寫成**背面／四分之三背面、沿消失點道路遠近縮放**的直式規格。v3 的「嚴格正側面、完全朝右、零透視」**不可**直接套用；文化敬意、品質門檻、去背殘留、循環接縫標準則沿用。

原型階段**不產正式圖**。執行期一律程式繪製 placeholder，畫面標 `PLACEHOLDER`。正式 atlas 到位後，只改 `public/assets/manifest.json` 與放入 PNG+JSON，不改 %FTP 或 gap 公式。

---

## 1. 為什麼必須另訂直式規格

GDD §3 選定方案 A：騎士在下三分之一，道路向畫面上方消失，人群從地平線接近。

| 項目 | v3 橫式側捲 | 本專案直式後追 |
|---|---|---|
| 鏡頭 | 正側面，角色朝右水平移動 | 騎士正後方略高，看向前方道路 |
| 角色朝向 | 嚴格 90° 側臉朝右 | **背面**為主；超越瞬間允許輕微四分之三背面 |
| 透視 | 零透視、同一水平線 | 角色本身仍正交繪製，**遠近由執行期 scale 處理**，禁止把消失點畫進 sprite |
| 基準尺寸 | 人物高度相對騎士 1.0H（760p） | 人物高度相對**並排時**騎士背面渲染高 1.0Hᵥ（540×960 邏輯解析度） |
| 位移 | 世界 x 捲動 | gap 積分 → `projectGapToScreen` 的 y／scale |

若把 v3 側視 atlas 貼上消失點道路，會出現「螃蟹走」：人物朝右、道路往上。正式素材必須重產背面循環。

---

## 2. 管線總覽（沿用 AI 流程，改視角）

```
Banana v3 背面定裝圖（用戶確認）
        │
        ▼
首幀 image-to-video（1280×720、24 fps、約 6 秒、原地循環）
        │
        ▼
步態週期偵測抽幀（全幀相似度，不憑感覺）
        │
        ▼
去背（綠幕優先；面積＋位置連通元件）
        │
        ▼
Phaser atlas PNG+JSON（腳底／輪底 pivot）
        │
        ▼
manifest.available = true → RideScene 載入；失敗則回退 placeholder
```

付費生成須先報估價、經用戶同意。定裝圖未經用戶確認「與期待相符」前，不進影片。本原型輪次**不執行**上述產圖。

品質門檻沿用 CHARACTER-QUALITY-STANDARD：

- 慢速角色（繞境步行）：循環首尾像素差 ≤ 3.0/255。
- 高動態角色（路跑、單車）：接縫差 < 相鄰幀平均差的 50%。
- 去背殘留（排除合法同色區）< 15 px/幀；洋紅／深色／棋盤格三背景檢查。
- 文化敬意：白沙屯繞境是護送同行，不是敵人、不是可擊敗對象。

---

## 3. 視角硬規則（每張直式素材必守）

1. **背面為主**：鏡頭在角色正後方，看見後腦、背、腳跟或後輪；行進方向朝畫面深處（遠離鏡頭），不是朝右。
2. **允許輕微四分之三背面**：頭可偏 ≤ 15°，仍須讀成「往前走／往前騎」，禁止轉成正側面或正面。
3. **正交角色、透視留給引擎**：人物與道具本身不要畫成梯形消失；遠近、左右車道由 `projectGapToScreen(gap, lane)` 的 y、x、scale 決定。
4. **原地循環**：影片中隊伍不位移出框、不靠近或遠離鏡頭；接近／遠離是遊戲內 gap 的事。
5. **純色背景**：優先綠幕。產圖前實測主色與綠幕色距（黃衣轎班、粉紅轎頂、白毛巾、號碼布不得被誤鍵）。白底僅在綠幕失敗且同色保護方案寫入規格後才允許。
6. **排除項**：no road, no vanishing point, no horizon, no cyclist-player, no ground shadow baked in, no UI, no side-profile facing right。
7. **接地錨點**：站立者腳底、單車後輪底在同一 baseline；執行期對齊投影 y，禁止浮空。

### 3.1 Prompt 開場（取代 v3 正側面宣告）

> A vertical rear-view 2D game sprite asset, camera directly behind the subjects as if following them down a road, characters seen from the back walking or riding away from the camera, slight three-quarter back angle allowed (head turn no more than 15 degrees), orthographic character drawing with no vanishing-point perspective baked into the sprite, isolated on a solid chroma-key green background. No side profile, no facing right, no road, no horizon, no player cyclist, no UI.

風格段仍鎖定 v3 Art Bible：乾淨墨線、cel-shaded、鮮明飽和、半寫實成人比例、台灣在地細節靠真實服裝與配件，不靠符號堆疊。

---

## 4. 角色定裝要點（直式背面）

### 4.1 騎士（玩家，背面）

- 公路車或訓練常見車，騎士彎腰握把，看見安全帽後方、背、臀、小腿與後輪。
- 踏頻循環：曲柄兩側交替，後輪可簡化轉動。
- 基準 **1.0Hᵥ**＝並排（gap=0、scale=1）時，後輪底到安全帽頂的渲染高度。邏輯解析度 540×960 下，目標 Hᵥ ≈ 118–132 px（對應 placeholder 騎士約此高度）。正式量測後回寫本節。
- 騎士固定畫面 `(VANISH_X, RIDER_Y)`，**不**隨 gap 縮放。

### 4.2 白沙屯繞境隊伍（ambient 護送）

- 背面可見：橘帽後方、背包與進香吊牌、粉紅轎頂與金獅頂飾、轎班黃衣背面「勇」字（須可讀）、竹轎桿。
- 禁止：血條、武器、嘲諷表情、把神轎畫成障礙或敵人。
- 站立香燈腳／轎班（腳底到帽頂）目標 **1.10–1.15 Hᵥ**；神轎含頂飾 **1.50–1.60 Hᵥ**。與 v3 相同：以人高度評估，不以隊伍總寬卡關。
- 互動文案維持「輕聲超越」「同行護送」。

### 4.3 路跑人群

- 背面跑步循環：騰空與落地可讀；號碼布在背面或側腰仍應可辨識為路跑，不要求每幀數字完全可讀（v3 已記錄側身遮擋限制）。
- 配速氣球在隊伍後上方，位置跨幀穩定。
- 人物高 1.10–1.15 Hᵥ。

### 4.4 單車集團

- 背面集團：後輪、車架三角、騎士背、安全帽。輪組轉動與踏頻一致，車架幾何不變形。
- 集團可略重疊，但每人後輪底仍落在同一 baseline。
- 騎乘者渲染高可略低於站立者，但仍以騎士 1.0Hᵥ 為尺。

---

## 5. 影片、抽幀、去背、atlas

與 v3 相同的技術步驟，僅改視角與檔名：

| 步驟 | 規格 |
|---|---|
| 影片 | 定裝圖首幀；1280×720；24 fps；約 6 秒；原地背面行進；純色背景 |
| 抽幀 | 每 2 幀取 1 幀 → 12 fps 基準；循環幀數＝週期幀數／2 |
| 去背 | 綠幕連通元件面積＋位置分類；soft alpha、despill、alpha-bleed |
| Atlas | Phaser PNG+JSON；幀名 `<action>_00` 起補零；pivot＝接地點置中 |
| 預覽 | 深色底循環 GIF；三背景檢查圖 |

建議路徑（與現有 manifest 一致）：

```
public/assets/baishatun/baishatun-procession.png
public/assets/baishatun/baishatun-procession.json
public/assets/marathon/marathon-crowd.png
public/assets/marathon/marathon-crowd.json
public/assets/peloton/cycling-peloton.png
public/assets/peloton/cycling-peloton.json
public/assets/rider/rider-back.png
public/assets/rider/rider-back.json
```

建議 cell（定版前可調，須記錄裁切與 baseline）：

| 角色 | 建議 cell | 動作 | 基準 fps |
|---|---|---|---|
| 繞境 | 960×512 | `walk_` | 12 fps＝步行節奏 |
| 路跑 | 960×560 | `run_` | 12 fps＝路跑步頻 |
| 集團 | 720×420 | `ride_` | 12 fps＝巡航踏頻 |
| 騎士 | 280×320 | `pedal_` | 隨踏頻 timeScale |

動畫速度連動改錨 **%FTP**，不錨絕對 km/h（風味時速只寫設計說明）：

```
timeScale = clamp(crowdAnchorRatio / 基準anchor, 0.7, 1.4)
```

道路捲動仍用 `displayKmh`；人群動畫不要跟玩家絕對時速綁死，否則低 FTP 會看到集團「用走的」。

---

## 6. 遠近縮放規則（scale-by-distance）

**唯一投影來源**：`src/world/projection.ts` 的 `projectGapToScreen(gap, lane)`。禁止在 Scene 或素材工具裡另寫 `y = f(gap)`。

畫面 +y 向下。騎士固定 `RIDER_Y = 0.72 × 960 = 691`。

| gap | 意義 | 畫面 y | pose.scale |
|---|---|---|---|
| 1.00 | 地平線前方 | ≈ HORIZON_Y (148) | 0.42 |
| 0.50 | 中距 | 線性內插 | 0.71 |
| 0.00 | 與騎士並排 | ≈ RIDER_Y (691) | 1.00 |
| < 0 | 在騎士後方 | 向畫面下緣 | 1.02–1.18 |
| > 1 | 即將回收 | 地平線再上 | 0.22 |

規則：

1. **Sprite 以並排尺寸入庫**。Atlas 內人物高對應 scale=1 的目標像素；執行期 `setScale(pose.scale × displayScaleAtRider)`。
2. **等比縮放**，禁止單獨拉寬或拉高來「塞進車道」。
3. **最小可讀**：`pose.scale < 0.40` 時可隱藏名稱標籤；角色本身仍繪製，直到 despawn。
4. **車道**：`x = VANISH_X + lane × roadHalfWidth`。遠方車道變窄，角色 x 跟著收，不要在 atlas 裡預先畫透視排列。
5. **繪製排序**：`pose.depth` 較大者較近、後畫。後方人群 depth 高於騎士前方人群。
6. **標籤**：placeholder 必須標 `PLACEHOLDER`；正式 atlas 改顯示人群名稱與該組巡航 %FTP。
7. **驗證**：同一人群 gap 從 0.8 → 0.3 時，y 必須上升、scale 必須上升（單元測試已鎖符號）。80% FTP 追上時人群往畫面下方變大。

`displayScaleAtRider` 寫在 manifest，用來把不同 cell 尺寸對齊 1.0Hᵥ，而不是改投影公式。

```
renderedHeight ≈ atlasContentHeight × displayScaleAtRider × pose.scale
```

站立者在 gap=0 時應落在 1.10–1.15 Hᵥ；若單一係數無法同時滿足人物與神轎，優先滿足人物並記錄道具實際倍率。

---

## 7. Placeholder 替換介面

執行期契約（程式已接）：

1. `loadAssetManifest('./assets/manifest.json')`
2. `resolveAssetMode(manifest, kind)` → `placeholder` | `atlas`
3. `resolveCrowdVisual(...)`：atlas 模式且貼圖存在才回 `atlas`，否則 **強制回退 placeholder**
4. `RideScene.preload`：僅 `available === true` 時 `this.load.atlas(key, textureUrl, atlasUrl)`
5. 繪製：atlas 成功 → sprite + pivot + `pose.scale`；否則 `drawCrowdPlaceholder` 並標 `PLACEHOLDER`
6. 載入失敗、JSON 壞掉、貼圖缺失：不得讓遊戲停擺，回退程式繪製

`public/assets/manifest.json` 欄位：

| 欄位 | 意義 |
|---|---|
| `available` | `false`＝原型 placeholder；`true`＝嘗試載入 atlas |
| `textureUrl` / `atlasUrl` | 相對 `public/` 的 PNG 與 JSON |
| `pivot` | 接地點，預設腳底／輪底置中 |
| `displayScaleAtRider` | gap=0、pose.scale=1 時的額外縮放 |
| `firstFrame` | 靜態或動畫起始幀名 |
| `anim` | 可選：`prefix`、`start`、`end`、`zeroPad`、`frameRate` |

替換步驟（正式素材到位後）：

1. 將通過 QA 的 PNG+JSON 放入上表路徑。
2. 填 pivot、displayScaleAtRider、firstFrame、anim。
3. 該角色 `available` 改 `true`。
4. 開遊戲確認：遠方變小、接近變大、失敗時仍見 placeholder。
5. **不要**改 `ftpAnchor.ts`、`CrowdSimulation` gap 積分或 `projection.ts` 符號。

騎士 atlas 使用同一套 `available` 旗標；未提供時繼續 `drawRiderPlaceholder`。

---

## 8. 驗收清單（正式產圖時逐項勾）

- [ ] 背面或 ≤15° 四分之三背面，無正側面朝右
- [ ] 角色正交，無烘焙消失點或道路
- [ ] 定裝圖經用戶確認，與風格錨點同畫風
- [ ] 影片原地循環，特徵跨幀一致，繞境「勇」字可讀
- [ ] 循環門檻達標並記錄數字
- [ ] 去背殘留 < 15 px/幀，三背景無口袋無白邊
- [ ] pivot 接地，gap=0 人物高符合 Hᵥ 倍率
- [ ] 遊戲內 scale 隨 gap 變化，方向與單元測試一致
- [ ] `available: true` 可載入；改回 `false` 或刪檔即回退 placeholder
- [ ] 繞境仍為護送語氣，無戰鬥化

---

## 9. 本輪狀態

- 規格已訂；**尚未**呼叫 Banana 或影片模型產圖。
- 原型三組人群與騎士皆為程式 placeholder。
- manifest 預留 atlas 路徑與 pivot，`available` 皆為 `false`。
- 人群巡航已分組（見 GDD）：繞境 48%、路跑 55%、集團 64%，皆為 %FTP，不是絕對時速。
