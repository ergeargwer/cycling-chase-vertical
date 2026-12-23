# 3D 模式效能預算 — Cycling Chase Vertical

版本：v0.6（2026-12-23）  
範圍：`?mode=3d` 的 three.js 後追街道。2D Phaser 路徑不在此文件。  
本專案不修改 `cycling-chase-game-v3`。

量測以直式 540×960、畫質「高」（pixelRatio 上限 1.5）、無陰影為準。中／低畫質見 [3D-MODE.md](3D-MODE.md)。實機 FPS 以 HUD 右上角與 `window.__threeDebug` 為準。

---

## 1. 預算目標

| 項目 | 目標 | 上限（降級前） |
|---|---|---|
| 幀率 | 60 fps 桌面、≥42 fps 中階手機 | 連續低於 42 fps 觸發自動降級 |
| Draw calls | 約 90–140 | 不宜超過 180 |
| 三角形 | 約 25k–55k（含 6 件街屋 GLB） | 不宜超過 80k |
| 像素比 | `min(devicePixelRatio, 1.5)` | 設定不開放無上限 |
| 即時陰影 | 關閉 | 不開 shadow map |
| 後製 | 無 | 不加速度模糊 pass |

瓶頸通常是 **街屋 GLB 的材質拆分** 與 **透明標籤 sprite**，不是人群積分。

---

## 2. Draw call 與面數估計

下列為程式幾何的保守估計；GLB 以目前 `public/models/*.glb` 六件、池內同時約 10 棟計算。

| 物件 | 同時數量 | Draw calls（約） | 三角形（約） | 備註 |
|---|---|---|---|---|
| 天空球 | 1 | 1 | 768 | BackSide shader，不寫深度 |
| 地面／道路／人行道／邊線 | 6 | 6 | 24 | 平面與細盒 |
| 車道虛線 | 28 | 28 | 336 | 可之後合併，目前可接受 |
| 路燈 | 20 | 60 | ~1.2k | 桿＋臂＋燈泡 |
| 街屋 GLB | 10 | 40–80 | 15k–35k | 依每棟 mesh 數；失敗則回退盒體 10 calls |
| 騎士 placeholder | 1 組 | ~18 | ~400 | 盒體＋輪圈 |
| 人群 placeholder | 3 組、13 人 | ~55 | ~2.5k | 含 emissive 標記與標籤 |
| 標籤 sprite | 4 | 4 | 8 | 騎士＋三組人群 |
| 行道樹 | 20 | 40 | ~1.6k | 樹幹＋樹冠 |
| 電線桿 | 16 | 32 | ~700 | |
| 電線 | 1 | 1 | 0（線段） | 單一 `LineSegments`，每幀更新頂點 |
| 路邊汽機車 | 6 | 12 | ~150 | 汽車兩盒、機車兩盒 |
| 招牌 emissive 小盒 | 10 | 10 | 120 | 夜間提高 emissive |
| 衝刺速度線 | 0–18 | 0–18 | 0–216 | 僅高速或衝刺；共用材質仍各一 call |

合計（全速、建築已載入）：**約 120–160 draw calls、3–5 萬三角形**。建築未載入或失敗時，盒體回退會明顯降低面數。

速度線、招牌、車輛、電線在 `minimal` 品質會關掉或隱藏，優先保幀率。

---

## 3. 已做的執行期措施

| 措施 | 位置 | 作用 |
|---|---|---|
| pixelRatio 上限依畫質 1.5／1.25／1.0 | `clampPixelRatio`、`threeQuality` | 避免 3x 手機把填充率打滿；設定寫入 localStorage |
| frustum culling | 街屋、路燈、人群、道具 | 鏡頭後方與視野外不送 |
| 街屋物件池 | `BuildingStreetPool` | 回收重排，不每幀 new GLB |
| 街道／道具 Z 回收 | `poolRecycle` | 無限街道，物件數固定 |
| 無陰影 | lights `castShadow = false` | 省 shadow pass |
| FPS EMA 與三級 juice | `FrameRateMonitor` | full／reduced／minimal |
| 減少動態 | 存檔 prefs | 關震動、速度線、人群彈跳 |
| 3D 動態 import | `main.ts` | 2D 開局不載 three.js 場景 |

自動降級**不改變** %FTP、gap、課表或 BLE。

---

## 4. 降級策略

沿用 2D 的幀率門檻：平均 FPS 低於 42 持續約 1.6 s 降一級；高於 54 再回升。

| 等級 | 3D 呈現 |
|---|---|
| full | 速度線最多 18、超越微震、FOV 隨速度、招牌／車輛／電線全開、人群動態全開 |
| reduced | 速度線減半、震動減弱、其餘場景保留 |
| minimal | 關速度線與震動；隱藏招牌、路邊車輛、電線；人群仍在，動態可留 |
| 減少動態 | 強制關震動、速度線、FOV 鎖定 62、人群回到靜態 placeholder 姿勢 |

pixelRatio 不隨等級再降，避免畫面突然變糊；若仍不足，下一輪再評估 1.25 上限。

---

## 5. 後續可做、本輪不做

1. 合併車道虛線與同材質路燈為 `InstancedMesh`，可再省數十 draw calls。
2. 街屋若單檔多材質，可在離線管線合併 mesh。
3. 標籤改 DOM 或 atlas，減少 canvas texture 上傳。
4. 以 `renderer.info` 在除錯 HUD 顯示實際 calls／triangles。

量測指令：

```bash
npm run build
npm run preview
```

開啟 `?mode=3d`，用瀏覽器開發者工具的 Rendering／Performance 對照本表。數字會隨 GPU 與是否成功載入 GLB 變動。
