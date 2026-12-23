# FIT 格式可行性 — Cycling Chase Vertical

版本：v0.4（2026-12-23）  
結論：**本原型先提供 CSV／JSON 匯出；FIT 列為後續可做、但不宜在瀏覽器原型硬做半套。**

---

## 1. 為什麼訓練平台常要 FIT

Garmin FIT（Flexible and Interoperable Data Transfer）是多數碼表、TrainingPeaks、Intervals.icu、Strava 裝置同步的二進位格式。完整活動檔通常包含：

| 訊息 | 用途 |
|---|---|
| `file_id` | 製造商、產品、序號、建立時間、檔案類型 `activity` |
| `record` | 逐秒或逐點：timestamp、power、cadence、speed、distance、heart_rate、grade |
| `lap` | 分段統計 |
| `session` | 整節：總時間、距離、平均／最大功率、NP 相關欄、TSS 可放 developer field |
| `activity` | 活動層級收尾 |
| CRC | 檔頭與檔尾校驗 |

本專案已有 NP／IF／TSS、區間時間、路線坡度與歷史摘要，**資料面足夠產出一份簡化 activity**。缺的是合規的二進位編碼與生態驗證。

---

## 2. 技術可行性

| 項目 | 評估 |
|---|---|
| 瀏覽器產生二進位 | 可行。可用 `Uint8Array` 手寫，或引入社群 encoder |
| 官方 FIT SDK | Garmin 提供 C／Java 等 SDK，授權與體積不適合直接塞進 Vite 原型 |
| JS 函式庫 | 社群有 encoder／decoder，但仍要處理 endian、base type、timestamp（FIT epoch 1989-12-31）、CRC-16 |
| 逐秒 record | 目前 `TrainingMetrics` 以 1 Hz 重採樣，可作為 record 來源；原型尚未把整節逐秒序列寫入 localStorage |
| 坡度／路線 | 可由 `RouteTracker` 的 grade 剖面寫入 `record.grade` |
| 匯入回遊戲 | 非本輪目標 |
| 平台接受度 | 缺 manufacturer ID、裝置名稱或 CRC 錯誤時，部分平台會拒收或顯示空白 |

---

## 3. 建議不做半套的原因

1. **CRC 與欄位定義錯誤時，檔案看起來能下載，平台卻拒收。** 半套 encoder 比沒有更難除錯。
2. **歷史目前只留最近 10 次摘要**，沒有逐秒功率。沒有 record 的 FIT 對訓練分析價值低。
3. **授權與商標**：正式產品若宣稱 Garmin 相容，需遵循 FIT Protocol 文件與品牌使用規範。
4. **CSV／JSON 已能滿足本輪驗收**：Excel、試算表、後續轉檔工具都能讀。

---

## 4. 建議落地順序

1. **現況（v0.4）**：設定畫面匯出最近 10 次的 JSON 與 CSV（UTF-8 BOM，方便 Excel）。
2. **下一階段**：騎乘中以 1 Hz 記錄 `{ t, watts, ratio, cadence, grade, distanceKm }`，結束本節可另存該節 JSON。
3. **FIT 最小可行**：只寫 `file_id` + `record(power, cadence, timestamp)` + `session` + CRC；用官方或知名 decoder 做 round-trip 測試。
4. **平台驗證**：至少用一個桌面 decoder 與一個訓練平台匯入，確認功率曲線與總時間。
5. **可選**：developer fields 寫入 TSS、路線 ID、課表達成功率。

---

## 5. 若實作 FIT，最小 record 對照

| 遊戲資料 | FIT 欄位 | 備註 |
|---|---|---|
| `Date.now()` | `record.timestamp` | 轉 FIT epoch 秒 |
| 平滑功率 | `record.power` | uint16，瓦 |
| 踏頻 | `record.cadence` | 目前由 %FTP 估算，非正式踏頻器 |
| 顯示時速 | `record.speed` | 風味時速，非 GPS |
| 累積距離 | `record.distance` | 由顯示時速積分 |
| 路線坡度 | `record.grade` | 剖面內插，非正式氣壓坡度 |
| NP／IF／TSS | `session` 或 developer field | 標準 session 未必含 TSS |

在逐秒紀錄與 CRC 測試完成前，README 不宣稱支援 FIT 匯出。
