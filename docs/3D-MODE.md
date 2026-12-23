# 3D 模式使用說明 — Cycling Chase Vertical

版本：v0.6（2026-12-23）  
適用：瀏覽器 `?mode=3d` 的 three.js 後追街道。預設仍是 2D Phaser。  
本專案不修改 `cycling-chase-game-v3`。

效能預算見 [3D-PERF.md](3D-PERF.md)。一般操作見 [MANUAL.md](MANUAL.md)。

---

## 1. 如何進入

1. `npm install` 後執行 `npm run dev`。
2. 控制列按 **3D 模式**，或開啟 `http://localhost:5173/?mode=3d`。
3. 再按 **2D 模式** 會回到 Phaser，並保留其他查詢參數。

2D 開局不會載入 three.js 場景。3D 與 2D 共用功率滑桿、課表、路線、暫停、結束本節與結算報告。

---

## 2. 畫面怎麼看

直式 9:16。騎士在畫面下方，面向道路前方（世界 −Z）。相機在騎士後上方。

| 區塊 | 內容 |
|---|---|
| HUD 左上 | 功率、%FTP、時速、踏頻、區間、路線坡度、日夜、NP、TSS、功率來源 |
| HUD 右上 | 幀率 |
| 課表進行中 | 目標功率帶、倒數、達成率 |
| 街道 | 六件街屋 GLB 沿兩側回收重排；人群與騎士為程式 placeholder |
| 底部標籤 | `3D PLACEHOLDER`；若有街屋改用盒體，會寫出件數 |

請核對方向：

- 較高 %FTP 時街道向鏡頭捲動較快。
- 追上前方人群時，人群的世界 Z 變大、靠近騎士。
- 左車道在 −X，右車道在 +X。
- 上坡時前方路面抬起，下坡落下；鏡頭仍在騎士後方。

相對位移仍錨在 %FTP，與 2D 相同：繞境 48%、路跑 55%、集團 64%。

---

## 3. 街屋載入

進入 3D 後會出現載入卡，顯示 `載入街屋 n / 6` 與進度條。

模型在 `public/models/`：

- `01-arcade-street-house.glb`
- `03-retro-sign-shop.glb`
- `05-grocery-store.glb`
- `08-townhouse.glb`
- `13-breakfast-shop.glb`
- `15-tea-shop.glb`

單件失敗不會讓場景空白：該槽改用程序化盒體街屋（牆、屋頂、門、窗），其餘成功的 GLB 照常使用。六件都失敗時，兩側全部改盒體，騎乘繼續。載入完成後卡片會短暫停留再關閉。

---

## 4. 結算

按 **結束本節** 或鍵盤 `E`，結算報告與 2D 相同，列出：

- NP、IF、TSS
- 做功、卡路里
- Z1–Z7 區間時間
- 超越／被超／拉開／同行／吸入／追趕

數據來自同一套 `TrainingMetrics`。暫停或結算時世界凍結，功率滑桿仍可調。`R` 或「再騎一節」重開本節。

3D 本輪不錄幽靈、不跑心率脫鉤；結算仍會寫入最近 10 次歷史。

---

## 5. 設定：3D 畫質

設定 → **3D 畫質**：高／中／低。寫入既有 localStorage 鍵 `cycling-chase-vertical:v1` 的 `prefs.threeQuality`。舊存檔缺此欄時回退 **高**。

| 檔位 | 像素比上限 | 抗鋸齒 | 招牌／車輛／電線 | 速度線 |
|---|---|---|---|---|
| 高 | 1.5 | 開 | 開 | 全額 |
| 中 | 1.25 | 開 | 開 | 約六成 |
| 低 | 1.0 | 關 | 關 | 關 |

像素比、道具與速度線在關閉設定後立刻套用。抗鋸齒在下次進入 3D 時套用。低幀率自動降級仍獨立運作，不改 %FTP 或課表。

減少動態會關震動、速度線，並把 FOV 鎖在 62。

---

## 6. 鍵盤與控制

與 2D 相同：滑桿、↑↓、1–5、Space／P 暫停、Esc、E 結束、R 再騎、M 靜音、G 切 ERG。路線、課表、天氣下拉仍可用；3D 顯示時速會跟路線坡度，天氣風阻本輪尚未接入 3D 積分。

Web Bluetooth 需要 localhost 或 HTTPS。失敗時立刻回模擬功率。

---

## 7. 除錯

開發時可在主控台看 `window.__threeDebug`：

- `cameraBehind()` 應為 true
- `buildingsLoaded()`、`buildingFallback()`、`buildingProgress()`
- `quality()` 為 `high`／`medium`／`low`
- `metrics()` 含 NP、TSS、區間時間

建置與測試：

```bash
npm test
npm run build
```
