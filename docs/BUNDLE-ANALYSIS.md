# Bundle 分析與效能建議 — Cycling Chase Vertical

版本：v0.4（2026-12-23）  
建置：`npm run build`（`tsc --noEmit && vite build`）  
分析時請以當次 `dist/assets/index-*.js` 為準；下列為策略，不綁死某次 hash。

---

## 1. 現況觀察

- 執行期依賴幾乎只有 **Phaser 4**。遊戲邏輯（功率、人群、課表、成就）是本專案 TypeScript，體積遠小於引擎。
- 生產包為單一主 JS + CSS + sourcemap。Phaser 佔絕大部分。
- 原型沒有圖檔 atlas（`available: false`），因此目前沒有貼圖下載成本。
- 直式場景每幀重繪 Graphics（道路、placeholder 人群、速度線），物件數量低，瓶頸比較可能是 **低階手機上的 Phaser 全量包解析** 與 **特效過量**，不是人群模擬本身。

本輪 `npm run build` 實測（v0.4，sourcemap 開啟）：

| 檔案 | 大小 | gzip |
|---|---|---|
| `dist/index.html` | 7.01 kB | 2.06 kB |
| `dist/assets/index-*.css` | 3.94 kB | 1.38 kB |
| `dist/assets/index-*.js` | 2,038.05 kB | 470.25 kB |

主 JS 超過 500 kB 的警告來自 Phaser，不是本輪新增系統。新增路線／成就／教學／匯出程式碼相對引擎可忽略。

建議在本機執行：

```bash
npm run build
ls -lh dist/assets
```

若要視覺化組成，可另加 `rollup-plugin-visualizer`（本輪不新增依賴，避免改 lock 與 CI）：

```bash
npx vite-bundle-visualizer
```

---

## 2. 已做的執行期措施

| 措施 | 位置 | 作用 |
|---|---|---|
| 速度線物件池 | `src/perf/ObjectPool.ts` | 粒子記錄重用，避免每幀配置 |
| 幀率 EMA 監控 | `src/perf/FrameRateMonitor.ts` | 平均低於約 42 fps 持續 1.6 s 則降 juice |
| Juice 三級 | full／reduced／minimal | 降級後減少或關閉速度線、閃光、震動 |
| 減少動態 | 設定 | 強制關速度線、閃光、鏡頭震動 |
| 自動降級開關 | 設定 | 可鎖定不降級，方便對照 |

`window.__rideDebug.fps` 可看即時 fps、平均 fps 與 quality。

---

## 3. 建議的 bundle 策略（依效益排序）

1. **維持 Phaser 為唯一重依賴。** 不要為了設定畫面再引入 UI 框架。
2. **正式 atlas 再評估分包。** 現在沒有大圖；之後人群 atlas 應走 `public/assets` 按需載入，不要打進主 JS。
3. **Phaser 客製打包（中長期）。** 本作用到 Scene、Graphics、Text、Sprite、Camera shake、Scale.FIT。若體積成為下載瓶頸，再評估 Phaser custom build，拿掉物理、粒子編輯器、3D 等未用系統。這會提高升級成本，原型階段不必做。
4. **動態 import 非開局模組。** 成就畫面、匯出、教學可維持同步——它們很小。真正值得拆的是未來的 FIT encoder 或大型 atlas loader。
5. **sourcemap 僅供除錯。** 正式上架可關 `build.sourcemap` 以縮小部署體積；本原型保留以便對照。
6. **避免把歷史逐秒序列塞進 localStorage。** 匯出若升級成逐秒 JSON，應改下載檔，不要讓主存檔膨脹。
7. **字型。** 目前用系統「Noto Sans TC／PingFang TC」，沒有額外 webfont，這點應保持。

---

## 4. 幀率與 juice 對照

| 等級 | 速度線 | 閃光 | 鏡頭震動 |
|---|---|---|---|
| full | 最多約 16 | 開 | 依震動設定 |
| reduced | 最多約 6 | 開 | 依震動設定 |
| minimal | 關 | 關 | 關 |
| 減少動態 | 關 | 關 | 關 |

自動降級只影響 juice 呈現，**不改變** %FTP、gap 積分、課表或 BLE。

---

## 5. 後續量測清單

- 中階 Android Chrome：開局 30 秒平均 fps、降級是否誤觸。
- 陽明山路線 + 速度線全開：確認降級後 gap 方向仍正確。
- 正式 atlas 接入後重跑 `ls -lh dist` 與首次內容繪製時間。
- 若主 JS gzip 後仍明顯拖慢訓練台平板開頁，再做 Phaser custom build 評估。
