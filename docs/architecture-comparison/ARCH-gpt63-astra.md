# 《島騎 Island Ride》產品與技術架構規格書

> **文件版本**：v1.0 — Architecture Baseline  
> **文件狀態**：可進入 Phase 0 執行  
> **專案代號**：Island Ride（暫名，正式名稱須商標檢索）  
> **產品類型**：直式智慧訓練台騎乘遊戲／室內自行車訓練軟體  
> **開發模式**：單人產品負責人 + AI Agent 團隊  
> **主要驗證平台**：iPad 原生容器 App  
> **主要開發技術**：TypeScript + three.js + Capacitor + Native BLE  
> **品質目標**：可公開銷售、可持續營運、可收費的商業軟體

---

# 0. Executive Summary — 執行摘要

## 0.1 核心產品決策

本專案不是將既有 three.js 原型繼續堆疊功能，而是建立一套以**真實騎乘、台灣文化場景、角色生命感、長期訓練價值**為核心的商業產品架構。

既有原型可以保留有價值的演算法、素材與實驗結果，但不得將原型品質視為正式版起點。

| 決策項目 | 定案 |
|---|---|
| 產品定位 | 有台灣文化與生活感的沉浸式室內騎乘訓練遊戲 |
| 核心畫面 | 9:16 直式、第三人稱後追、3D 透視 |
| 主引擎 | three.js，WebGL 2 為發布基線 |
| 語言 | TypeScript，開啟 strict mode |
| UI | DOM/CSS + React，與即時渲染迴圈隔離 |
| iPad BLE | Capacitor + Swift CoreBluetooth Native Plugin |
| Android BLE | Capacitor + Kotlin Native Plugin |
| 桌面 BLE | Chrome／Edge Web Bluetooth |
| 美術方向 | Stylized Realism，風格化寫實 |
| 角色技術 | 近景完整 3D 骨骼動畫，中遠景採混合 LOD |
| 場景技術 | 模組化 3D 建築 + 程序化組裝 + 人工編排地標 |
| 人群技術 | Skeletal Mesh + Instancing + 多視角 Sprite／Impostor |
| 訓練核心 | 獨立 deterministic simulation domain |
| 存檔 | Local-first，SQLite／IndexedDB |
| 雲端 | 選配同步，非騎乘必要依賴 |
| 初期商業模式 | 免費體驗 + 買斷基礎內容 + 付費擴充 |
| MVP 目標 | 驗證完整騎乘體驗及品質，不公開收費 |
| v1.0 目標 | iPad App Store 正式銷售 |
| 預估開發期 | 9–15 個月，依單人投入與美術返工率調整 |

## 0.2 四項不可妥協原則

1. **沒有骨骼動畫與正式貼圖的主要角色，不得進入商業組建。**
2. **沒有實機訓練台驗證的功能，不得標記為完成。**
3. **沒有品質閘門的 AI 生成素材，不得直接進入正式資產庫。**
4. **遊戲畫面降級可以接受，訓練控制與騎乘紀錄失效不可接受。**

## 0.3 前一版失敗原因與架構對策

| 前一版問題 | 根本原因 | 本案強制對策 |
|---|---|---|
| Meshy 灰模生硬 | 生成模型直接入遊戲 | 建立 Retopology、材質、Rig、動畫、驗收管線 |
| 角色只靠 bobbing | 缺少真正的動作系統 | 骨骼、IK、接觸點、動作混合 |
| 頂點色分帶 | 缺少 UV 與貼圖 | 正式 PBR 材質及風格化光照 |
| 建築不斷重複 | 缺乏組合規則與地標 | Grammar-based 街區生成與人工編排 |
| 場景沒有生命 | 所有物件靜態存在 | 分層人群、交通、生態、事件系統 |
| iPad 無法連訓練台 | WebKit 不提供 Web Bluetooth | 原生 CoreBluetooth Bridge |
| 品質憑主觀判斷 | 無驗收基準 | Golden Scene、Golden Assets、量化報告、盲評 |
| AI 持續修改卻難以收斂 | 任務邊界不清 | ADR、Schema、交付契約、版本鎖定 |

---

# 1. 需求釐清與產品定位

## 1.1 核心體驗一句話

> **踩自己的真實功率，騎進一條會呼吸、有台灣人情味的街道，在不知不覺中完成今天的訓練。**

## 1.2 目標用戶

### Primary Persona：有訓練台的台灣自行車使用者

| 屬性 | 定義 |
|---|---|
| 年齡假設 | 25–55 歲 |
| 設備 | 智慧訓練台、功率計、心率帶、iPad |
| 使用情境 | 下班後、雨天、夏季、清晨室內訓練 |
| 單次騎乘 | 20–90 分鐘 |
| 痛點 | 現有產品昂貴、畫面陌生、訓練枯燥 |
| 購買動機 | 在熟悉的文化環境中完成有意義的訓練 |

### Secondary Persona：休閒運動與減脂族群

- 不熟悉 FTP、TSS 等專業術語。
- 希望有簡單的跟騎與每日任務。
- 喜歡解鎖景點、收藏、角色互動。
- 不希望進入競技壓力大的多人環境。

### Tertiary Persona：海外台灣人與文化旅遊騎乘者

- 對台灣街景及地方文化有興趣。
- 重視場景辨識度與旅遊體驗。
- 願意購買季節性、地方性路線。

---

## 1.3 商業定位

### 競品差異化

| 面向 | Zwift | MyWhoosh | Rouvy | 本專案 |
|---|---|---|---|---|
| 核心價值 | 社交競賽、生態系 | 虛擬騎乘與訓練 | 實景路線 | 台灣文化沉浸與日常訓練 |
| 視覺 | 風格化 3D | 3D 世界 | 實景影片結合虛擬騎士 | 風格化 3D 台灣街道 |
| 社交需求 | 高 | 中高 | 中 | 初期低 |
| 路線價值 | 全球虛擬世界 | 大型路線庫 | 真實地景 | 地方文化、生活感 |
| 操作情境 | 多裝置 | 多裝置 | 多裝置 | 優先最佳化直式平板 |
| 訓練定位 | 完整 | 完整 | 完整 | 精準、易用、離線可用 |
| 本案競爭策略 | 不競爭規模 | 不競爭免費內容量 | 不競爭實景覆蓋 | 競爭文化、情感、使用便利性 |

以上為產品方向比較，非競品最新功能與價格的完整調查；Phase 0 須重新確認市場現況。

### 差異化護城河

1. 台灣街道模組與文化素材庫。
2. 具行為邏輯的地方人群及事件。
3. 直式畫面下專門設計的騎乘體驗。
4. 能離線運作的完整訓練核心。
5. 輕量、低進入門檻、非強迫訂閱。
6. 可持續推出地方路線及文化內容的生產管線。

---

## 1.4 定價與營收假設

建議初期不採純訂閱制。單人團隊在尚未具備持續產出能力前，不應承諾固定頻率的大型內容更新。

| 商品 | 建議售價假設 | 內容 |
|---|---:|---|
| 免費體驗版 | NT$0 | BLE 配對、短程體驗路線、基礎課表 |
| Standard | NT$790–1,290 | v1.0 完整基礎內容 |
| 地方路線 DLC | NT$149–299 | 新路線、文化活動、相關收藏 |
| 大型擴充包 | NT$399–599 | 新區域、活動、訓練計畫 |
| 未來選配訂閱 | NT$99–199／月 | 雲端進階分析、持續更新內容，v1.0 不導入 |

價格均為待市場驗證假設，不代表正式商店定價。

### 商業驗證指標

正式大規模製作前，至少完成：

- 訪談 15–30 位有智慧訓練台的潛在用戶。
- 取得至少 20 位願意實際安裝測試的用戶。
- 完成至少 50 次外部有效騎乘。
- 驗證 NT$790、990、1,290 三個價格帶的購買意願。
- 收集願付價格與實際付費轉換，兩者分開記錄。

---

## 1.5 核心遊戲循環

```text
開啟 App
   ↓
自動辨識／連接訓練台
   ↓
選擇今日課表、自由騎乘或訓練計畫
   ↓
進入台灣街道
   ↓
真實踩踏驅動角色
   ↓
遇見人群、騎士、地標與文化事件
   ↓
完成訓練／抵達目的地
   ↓
功率曲線、NP、IF、TSS、成就結算
   ↓
解鎖路線、收藏、個人成績
   ↓
形成下一次騎乘動機
```

## 1.6 非目標（Non-goals）

v1.0 明確不做：

- 大型即時多人線上世界。
- 電競級伺服器競賽與反作弊。
- 自研完整 3D 遊戲引擎。
- 開放世界任意轉向與碰撞駕駛。
- 擬真交通事故或傷害系統。
- GPS 真實導航與全台道路重建。
- 完整公路車維修、換檔及器材模擬。
- 全動態全球天氣及即時日夜循環。
- 使用者自行生成與分享 3D 世界。
- 需要持續連網才能完成一般騎乘。
- 醫療診斷、治療或醫療級訓練建議。
- 將宗教隊伍設計為敵人、障礙、可攻擊對象。
- 尚未完成授權確認的真實品牌、商標、第三方角色。

---

# 2. 商業銷售等級品質門檻

以下為產品內部 Release Gate，不是對現有成果的描述。

所有效能、品質與成本數值需經 Phase 0–2 實測校準。不得由 Agent 自行降低門檻以通過驗收。

## 2.1 裝置基準

| 等級 | 參考裝置 | 目標 |
|---|---|---|
| Minimum | iPad 第 9 代或經確認的同級裝置 | 穩定 30 FPS，低畫質 |
| Target | iPad Air M1 或同級 | 穩定 60 FPS，標準畫質 |
| High | M2／M4 系列 iPad | 60 FPS，高畫質 |
| Desktop | 支援 WebGL 2 的主流桌面 Chrome | 60 FPS |
| Android | 代表性中高階平板／手機 | 後續商業驗證 |

**待裁決：實際主要 iPad 型號與最低支援規格。**

未取得實機數據前，上表僅為候選支援矩陣，不能對外宣稱相容。

---

## 2.2 美術品質標準

### 2.2.1 角色比例

沿用已建立的騎士高度基準。

定義：

- `1.0H`：標準騎士騎乘姿勢下，地面至頭盔頂部高度。
- 比例測試必須在相同距離、攝影機焦距、地面座標下進行。
- 身體比例與世界物理尺度分別驗收。

| 資產 | 建議比例 |
|---|---:|
| 玩家騎士 | 1.00H |
| NPC 公路車騎士 | 0.94–1.06H |
| 成人行人 | 1.15–1.35H |
| 路跑者 | 1.10–1.30H |
| 外送機車騎士 | 0.95–1.15H |
| 轎車 | 1.00–1.20H |
| 一樓店面高度 | 2.30–3.20H |
| 大型車輛 | 依實際車型與尺度表 |

以上為初始美術比例區間，Phase 0 應以既有已驗證比例表為優先，建立唯一的 `scale-spec.json`。

### 2.2.2 骨骼與角色模型

| 項目 | 商業門檻 |
|---|---|
| 英雄角色 | 完整 Skinned Mesh，不接受靜態人體 |
| 主角骨骼 | 建議 45–75 bones |
| 近景 NPC | 建議 30–60 bones |
| 每頂點骨骼權重 | 最多 4 |
| 權重正規化 | 100% 通過檢查 |
| 缺失骨骼 | 0 |
| 近景人物 T-pose 暴露 | 0 frame |
| 明顯關節塌陷 | 0 個 P0／P1 缺陷 |
| 手腳穿模 | 不得於正常後追視角持續可見 |
| 玩家踏板腳部偏差 | P95 ≤ 1.5 cm |
| 手掌握把偏差 | P95 ≤ 2 cm |
| 靜態站立 NPC | 必須具 Idle、重心轉移或環境互動 |

主角動作不得以整體模型上下位移替代踩踏、重心轉移及身體協調動畫。

### 2.2.3 動畫接縫

以固定 timestep 取樣檢查。

| 項目 | 初始驗收門檻 |
|---|---:|
| 循環首尾 Root 平移偏差 | ≤ 1 cm，排除預期 Root Motion |
| 主要關節循環姿勢偏差 | ≤ 2° |
| 循環速度跳變 | ≤ 該循環峰值速度 10% |
| 行走支撐腳滑移 | 每次接觸 ≤ 3 cm |
| 騎乘轉速對應誤差 | 穩態踏頻誤差 ≤ 2 RPM |
| 明顯循環跳格 | 0 |
| 同群組相同動作同步 | 不得連續呈現整群完全同相位 |

踩踏測試必須包含：

- 0 RPM。
- 40 RPM。
- 60 RPM。
- 90 RPM。
- 110 RPM。
- 130 RPM。
- 加速、減速、滑行、重新踩踏。

### 2.2.4 貼圖與材質

| 資產 | Base Color | Normal | ORM |
|---|---|---|---|
| 玩家角色 | 2K | 必須 | 必須 |
| 玩家單車 | 1K–2K | 必須 | 必須 |
| 近景主要 NPC | 1K–2K | 必須 | 必須 |
| 一般 NPC | 512–1K | 視需求 | 必須或材質常數 |
| 地標建築 | 1K–2K | 必須 | 必須 |
| 一般街屋 | 共用 1K–2K Atlas | 共用 | 共用 |
| 遠景物件 | 256–512 | 選配 | 選配 |

規範：

- Base Color 使用 sRGB。
- Normal、ORM 使用線性資料。
- ORM：Occlusion／Roughness／Metallic。
- 正式發布貼圖優先使用 KTX2。
- 不得以頂點色分區取代正式角色服裝及人體材質。
- 不得將 AI 光照與陰影全部烘入 Base Color。
- 不得存在未處理的生成浮水印、亂碼、錯字招牌。
- 大面積材質不得有明顯 UV 接縫與拉伸。

### 2.2.5 Sprite／Impostor 去背品質

既有影片抽幀成果保留，但重新定義使用範圍。

| 項目 | 門檻 |
|---|---:|
| 非預期背景殘留 | ≤ 主體面積 0.2% |
| 明顯白邊／黑邊 | 目標顯示尺寸 ≤ 1 px |
| 主體裁切 | 0 frame |
| Foot Anchor 漂移 | ≤ 主體高度 1% |
| 非預期畫面閃爍 | 0 個可辨識缺陷 |
| Atlas 串色 | 0 |
| 循環突跳 | 0 個可辨識缺陷 |

檢驗背景：

- 純白。
- 純黑。
- 高飽和洋紅。
- 實際街景。
- 夜市場景。

**若既有驗收門檻比本文件嚴格，沿用既有門檻。**

---

## 2.3 場景生命感

商業版不能只是「很多模型放在道路兩側」。

### 場景密度目標

| 類型 | 一般住宅街區 | 商業街區 | 夜市／活動區 |
|---|---:|---:|---:|
| 同畫面可見 NPC | 5–15 | 12–30 | 30–80 |
| 近景完整骨骼角色 | 3–6 | 4–8 | 6–12 |
| 動態交通角色 | 1–4 | 2–6 | 依事件控制 |
| 可辨識店面變體 | ≥ 12 | ≥ 20 | ≥ 20 |
| 每 30 秒微事件 | ≥ 1 | ≥ 2 | ≥ 3 |
| 特殊地標間距 | 400–800 m | 300–600 m | 人工編排 |

上述密度為 Target 裝置目標，Minimum 裝置允許以 LOD、Impostor 和遠景群組替代，不能直接清空主要場景內容。

### 重複性門檻

- 相同完整建築組合，連續 200 m 內不得重複。
- 相同服裝、體型、動作組合不得在近景連續出現。
- 地標模型不得於同一街區重複使用。
- 每 60 秒正常騎乘至少出現一次可辨識的場景變化。
- 10 分鐘騎乘測試不得出現明顯區塊循環接縫。
- 固定路線須有可辨識地理順序，不得只是隨機無限街道。

### 場景生命感來源

至少包含以下四層：

1. **人物層**：走路、跑步、交談、招手、騎乘。
2. **交通層**：機車、單車、配送、停靠與超車。
3. **環境層**：旗幟、布簾、樹葉、燈光、攤販蒸氣。
4. **音景層**：輪胎、鏈條、街道、人群、地方文化環境音。

---

## 2.4 效能門檻

### Release Performance Budget

| 指標 | Minimum | Target |
|---|---:|---:|
| 目標 FPS | 30 | 60 |
| Frame Time P95 | ≤ 38 ms | ≤ 20 ms |
| Frame Time P99 | ≤ 60 ms | ≤ 33 ms |
| >100 ms 畫面停頓 | ≤ 2 次／10 分鐘 | ≤ 1 次／10 分鐘 |
| 首次可操作時間 | ≤ 8 秒 | ≤ 5 秒 |
| 已安裝路線載入 | ≤ 12 秒 | ≤ 8 秒 |
| 路線串流停頓 | 不得造成可感知凍結 | 同左 |
| 連續騎乘 | ≥ 90 分鐘 | ≥ 120 分鐘 |
| 記憶體持續增長 | 穩態後 60 分鐘 ≤ 10% | 同左 |

測試條件：

- 正式 Release Build。
- 不開啟開發工具。
- 實際 Native 容器。
- 環境溫度、螢幕亮度、電源狀態記錄。
- 至少 3 次重複測試。
- 包含一般街道、夜市、繞境最壞場景。

### 初始渲染預算

| 項目 | Minimum | Target |
|---|---:|---:|
| 同畫面 Draw Calls | ≤ 120 | ≤ 220 |
| 可見三角形 | ≤ 300K | ≤ 650K |
| 高品質骨骼角色 | ≤ 6 | ≤ 12 |
| 即時陰影光源 | 0–1 | 1 |
| 貼圖駐留預算 | 200 MB | 350 MB |
| Runtime 記憶體工作目標 | ≤ 650 MB | ≤ 1 GB |
| 內部解析度 | 動態 0.65–1.0 | 動態 0.75–1.0 |

記憶體數字是工程預算，不是 iOS 保證可用上限。必須以 Instruments 與實際 WebView 終止紀錄確定安全值。

### 檔案大小

| 項目 | 目標 |
|---|---:|
| App 基礎安裝包 | ≤ 200 MB |
| 首條可騎路線資產 | ≤ 120 MB |
| 共享角色與環境包 | ≤ 180 MB |
| 單條新增路線 | ≤ 150 MB |
| v1.0 全內容下載 | ≤ 1.2 GB |
| 單次一般更新 | 優先 ≤ 50 MB |

正式商店限制須於發布前依當期平台政策重新核對。

---

## 2.5 穩定性與可靠性

| 指標 | v1.0 門檻 |
|---|---:|
| Crash-free Sessions | ≥ 99.5% |
| 騎乘紀錄不可恢復遺失 | 0 個已知案例 |
| 訓練台意外斷線偵測 | ≤ 3 秒，依裝置資料頻率調整 |
| 正常環境重連成功率 | ≥ 95%／30 秒內 |
| 已配對訓練台連線成功率 | ≥ 98% |
| 騎乘資料 checkpoint | 每 5 秒或更短 |
| App 異常終止後紀錄恢復 | 可恢復至最後成功 checkpoint |
| 控制命令錯誤未處理 | 0 |
| 已知 P0／P1 缺陷 | 0 |

Crash-free 指標至少以 1,000 次 Beta Session 作為初步觀測基礎；樣本不足時必須揭露樣本數，不得以少量成功測試宣稱已達長期可靠性。

---

## 2.6 授權與合規

### 每項素材必須具備 Asset Manifest

```json
{
  "assetId": "npc.runner.female.001",
  "version": "1.2.0",
  "sourceType": "ai-generated",
  "sourceTool": "Meshy",
  "sourceAssetId": "source-uuid",
  "license": "commercial-plan-verified",
  "licenseEvidence": "licenses/meshy/2026-07.pdf",
  "referenceRightsVerified": true,
  "commercialUseVerified": true,
  "redistributionRestrictions": [],
  "attributionRequired": false,
  "reviewStatus": "approved"
}
```

### 授權規則

| 類別 | 必要檢查 |
|---|---|
| Banana v3 | 商業使用條款、輸入參考權利、生成日期及方案 |
| Meshy | 生成當時方案、輸出權利、公開／私人資產條款 |
| Rocketbox | 逐一確認來源倉庫、動作檔案及 MIT 適用範圍 |
| CC0 素材 | 保存來源 URL、作者、授權證明 |
| 影片抽幀 | 必須擁有影片使用、人物及衍生素材權利 |
| 字型 | App 嵌入、商業使用、修改與再發布權 |
| 音樂 | 錄音、詞曲、同步、遊戲散布權 |
| 環境錄音 | 避免未授權音樂及可辨識私人對話 |
| 品牌招牌 | 優先虛構品牌，避免未授權商標 |
| 宗教文化 | 文化顧問審查，必要時取得場域或主辦方授權 |

**有 MIT 授權的程式碼，不代表其示範角色、動畫、貼圖一定全部適用 MIT。**

商業發布前須產出：

- 第三方授權清冊。
- Attribution 頁面。
- AI 生成紀錄。
- 素材來源與修改紀錄。
- 開源軟體 SBOM。
- 權利未確認素材清單，必須為空。

---

# 3. 技術架構

## 3.1 引擎選型定案

### 主方案：three.js + TypeScript + Capacitor

| 技術 | 定位 | 決策 |
|---|---|---|
| three.js | 3D 渲染 | 採用 |
| React | UI、設定、課表、報表 | 採用 |
| Capacitor | iOS／Android App 容器 | 採用 |
| Swift CoreBluetooth | iPad BLE | 採用 |
| Kotlin BLE | Android BLE | 後續採用 |
| Babylon.js | Retarget／動畫管線備選 | 保留技術驗證 |
| Phaser 4 | 2D 遊戲框架 | 不作主引擎 |
| PixiJS | 大量 2D Sprite | 有實測必要才導入 |
| Godot | 未來原生 3D 重構方案 | 保留 ADR |
| WebGPU | 未來高階渲染 | 非 v1.0 必要依賴 |

### 為何仍選 three.js

前一版生硬的主因是資產品質與動畫管線不足，而不是 three.js 無法呈現正式骨骼動畫。

three.js 足以支援：

- glTF／GLB。
- Skinned Mesh。
- AnimationMixer。
- PBR 材質。
- KTX2。
- GPU Instancing。
- 自訂 Shader。
- 動態 LOD。
- Post-processing。
- 場景串流。

更換引擎不能自動解決：

- 沒有骨架。
- 沒有正確權重。
- 沒有貼圖。
- 動作不自然。
- 人群同步。
- 場景重複。
- iPad Web Bluetooth 缺失。

### 引擎退出條件

Phase 2 結束時，符合以下任一條件才啟動引擎重評估：

1. 經兩輪最佳化仍無法在 Target iPad 達成穩定 30 FPS。
2. iOS WebView 持續因記憶體或 GPU 問題終止。
3. 角色骨骼系統存在無法透過離線管線解決的結構性限制。
4. 原生背景控制與 App 生命周期需求無法透過 Capacitor 滿足。

不因單一模型表現不佳立即重寫引擎。

---

## 3.2 系統架構圖

```mermaid
flowchart TB
    UI[React UI / HUD]
    APP[Application Layer]
    SIM[Simulation Core]
    TRAIN[Training Engine]
    WORLD[World / NPC Simulation]
    RENDER[three.js Renderer]
    AUDIO[Audio Engine]

    DEVICE[Device Service]
    IOS[Swift CoreBluetooth]
    ANDROID[Kotlin BLE]
    WEB[Web Bluetooth]
    MOCK[BLE Simulator]

    SAVE[Local Repository]
    CLOUD[Optional Cloud Sync]
    CONTENT[Content / Asset Manager]
    TELEMETRY[Diagnostics]

    UI --> APP
    APP --> SIM
    APP --> TRAIN
    APP --> DEVICE
    DEVICE --> IOS
    DEVICE --> ANDROID
    DEVICE --> WEB
    DEVICE --> MOCK

    DEVICE --> SIM
    TRAIN --> DEVICE
    TRAIN --> SIM
    SIM --> WORLD
    WORLD --> RENDER
    WORLD --> AUDIO
    SIM --> RENDER
    SIM --> SAVE
    SAVE --> CLOUD
    CONTENT --> RENDER
    CONTENT --> WORLD
    APP --> TELEMETRY
```

### 核心原則

- Renderer 只能讀取 Simulation State，不得決定功率、距離和訓練結果。
- BLE Adapter 不得直接依賴 three.js。
- NPC 行為不可直接控制訓練台。
- UI 只能透過 Command 操作應用層。
- 雲端斷線不得中斷本機騎乘。
- 訓練及物理計算不得依賴畫面 FPS。

---

## 3.3 Monorepo 目錄

```text
island-ride/
├── apps/
│   ├── client/
│   ├── ios/
│   ├── android/
│   └── asset-reviewer/
├── packages/
│   ├── domain/
│   ├── simulation/
│   ├── training/
│   ├── device-core/
│   ├── device-ftms/
│   ├── device-web/
│   ├── device-native/
│   ├── device-mock/
│   ├── world/
│   ├── npc/
│   ├── animation/
│   ├── renderer-three/
│   ├── audio/
│   ├── ui/
│   ├── persistence/
│   ├── sync/
│   ├── content/
│   ├── telemetry/
│   └── shared/
├── content/
│   ├── manifests/
│   ├── routes/
│   ├── workouts/
│   ├── plans/
│   ├── events/
│   └── localization/
├── assets/
│   ├── source/
│   ├── intermediate/
│   ├── approved/
│   └── runtime/
├── tools/
│   ├── blender/
│   ├── gltf/
│   ├── texture/
│   ├── animation-validator/
│   ├── sprite-validator/
│   ├── route-builder/
│   └── benchmark/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── golden/
│   ├── hardware/
│   └── performance/
├── docs/
│   ├── adr/
│   ├── specs/
│   ├── tasks/
│   ├── qa/
│   └── licenses/
└── .github/workflows/
```

### Repository 規則

- Git 管理程式碼及文字設定。
- 大型原始美術使用 Git LFS 或獨立物件儲存。
- 不將所有生成失敗結果提交主分支。
- 自動生成產物必須能由來源及工具重新建立。
- 核心套件版本以 lockfile 鎖定。
- 使用 pnpm workspace。
- 禁止循環依賴與跨 package 深層 import。

---

# 4. BLE 與智慧訓練台架構

## 4.1 平台定案

| 平台 | BLE 實作 | 商業支援 |
|---|---|---|
| iPad Safari | 不支援 Web Bluetooth | 不提供直接訓練台連線 |
| iPad Chrome | 不依賴其 Web Bluetooth 能力 | 不列為支援方案 |
| iPad Capacitor App | Swift CoreBluetooth | v1.0 主力 |
| iPhone Capacitor App | 共用 Swift Plugin | 完成適配後支援 |
| Android Chrome | Web Bluetooth | 開發與相容性驗證 |
| Android App | Kotlin BLE | v1.1 候選 |
| Windows Chrome／Edge | Web Bluetooth | 開發／後續公開版本 |
| macOS Chrome | Web Bluetooth，依裝置驗證 | 次要支援 |

**Capacitor 本身不會自動提供 BLE。**

必須另外實作或整合具完整能力的 Native BLE Plugin，包括掃描、連線、讀寫、訂閱、Indication、斷線、重連與生命週期處理。

## 4.2 BLE Service 支援範圍

| Service | UUID | 功能 |
|---|---|---|
| Fitness Machine Service | `0x1826` | 智慧訓練台 |
| Cycling Power Service | `0x1818` | 獨立功率計 |
| Cycling Speed and Cadence | `0x1816` | 踏頻／速度 |
| Heart Rate Service | `0x180D` | 心率帶 |
| Battery Service | `0x180F` | 電量，選配 |

FTMS 必須處理：

| Characteristic | UUID |
|---|---|
| Fitness Machine Feature | `0x2ACC` |
| Indoor Bike Data | `0x2AD2` |
| Supported Resistance Level Range | `0x2AD6` |
| Supported Power Range | `0x2AD8` |
| Fitness Machine Control Point | `0x2AD9` |
| Fitness Machine Status | `0x2ADA` |

### 實作要求

- 依 Flags 解析 Indoor Bike Data，不得寫死欄位 offset。
- 正確處理 signed／unsigned、單位倍率、缺失欄位。
- 依 FTMS Feature 宣告判斷控制能力。
- 不假設支援 FTMS 就同時支援 ERG 和 Simulation。
- Control Point 需啟用 Indication，再執行控制交易。
- 命令序列化，同時間只允許一筆待回應命令。
- 實作 Request Control、Set Target Power、Set Indoor Bike Simulation Parameters 等必要程序。
- 依裝置支援實作 Start／Resume、Stop／Pause。
- 記錄拒絕、無控制權、不支援與超時結果。

FTMS 欄位、操作碼及資料格式以採用版本的 Bluetooth SIG 規格為唯一準據。

---

## 4.3 Device Abstraction

```ts
type TrainerMode =
  | "readonly"
  | "erg"
  | "simulation";

interface DeviceCapabilities {
  power: boolean;
  cadence: boolean;
  heartRate: boolean;
  erg: boolean;
  simulation: boolean;
  minPowerW?: number;
  maxPowerW?: number;
  powerStepW?: number;
}

interface RideSample {
  timestampMs: number;
  powerW: number | null;
  cadenceRpm: number | null;
  heartRateBpm: number | null;
  speedMps: number | null;
  sourceId: string;
  quality: "valid" | "stale" | "missing";
}

interface TrainerAdapter {
  scan(): Promise<DeviceInfo[]>;
  connect(deviceId: string): Promise<void>;
  disconnect(): Promise<void>;

  getCapabilities(): Promise<DeviceCapabilities>;
  requestControl(): Promise<ControlResult>;

  setErgPower(watts: number): Promise<ControlResult>;

  setSimulation(
    params: SimulationParameters
  ): Promise<ControlResult>;

  stopControl(): Promise<ControlResult>;

  subscribeSamples(
    callback: (sample: RideSample) => void
  ): Unsubscribe;
}
```

Native Bridge 傳輸以帶單位和時間戳的標準化事件為主。原始 BLE 封包僅於使用者同意的診斷模式保留，避免每 frame 跨橋接呼叫。

### 感測器來源仲裁

支援以下情境：

- 訓練台提供全部資料。
- 訓練台負責阻力，外部功率計提供功率。
- 心率帶獨立連線。
- 踏頻感測器補充缺失踏頻。
- 僅唯讀功率裝置。

功率來源切換必須：

1. 明確指定主來源。
2. 不對不同裝置功率直接平均。
3. 騎乘中切換時記錄事件。
4. 避免顯示來源與實際 ERG 控制來源混淆。

外部功率計 PowerMatch 閉迴路控制不納入 v1.0，除非具備充分的實機驗證。

---

## 4.4 連線狀態機

```mermaid
stateDiagram-v2
    [*] --> Disconnected
    Disconnected --> Scanning
    Scanning --> Connecting
    Connecting --> Discovering
    Discovering --> Subscribing
    Subscribing --> ReadyReadonly
    ReadyReadonly --> RequestingControl
    RequestingControl --> ReadyControlled
    ReadyControlled --> Riding
    ReadyReadonly --> Riding
    Riding --> Reconnecting: Connection Lost
    Reconnecting --> Discovering: Restored
    Reconnecting --> Paused: Timeout
    Riding --> Paused: User Pause
    Paused --> Riding: Confirm Resume
    Riding --> Disconnected: End Ride
    Connecting --> Disconnected: Failure
```

### 斷線處理

| 時間 | 行為 |
|---|---|
| 0–2 秒 | 顯示短暫資料延遲，停止新增阻力變更 |
| 2–3 秒 | 標記 stale，畫面提示 |
| >3 秒 | 暫停課表推進，進入重連 |
| 3–30 秒 | 分段退避重連 |
| >30 秒 | 顯示重新連線／結束並保存 |
| 重連成功 | 重新探索能力、取得控制權、確認恢復 |

不得無期限重播最後一筆功率。

### 控制安全規則

- ERG 與 Simulation 互斥。
- 所有控制值限制於裝置支援範圍及使用者設定範圍。
- 預設阻力調整使用漸進變化。
- 強度大幅跳升需經課表規則與上限驗證。
- 暫停時嘗試執行該裝置支援的安全停止程序。
- BLE 完全斷線時，不得假設 App 仍能降低阻力。
- 顯示「停止踩踏／依裝置操作解除阻力」提示。
- 重新連線後不得直接恢復先前高功率負載。
- App 被鎖定、切背景、WebView 異常時必須進入明確的暫停或安全策略。

iOS 背景執行並非永久保證。v1.0 採「前景騎乘、離開前景安全暫停」，不承諾背景持續完成課表。

---

## 4.5 硬體相容性矩陣

至少驗證：

- 使用者實際持有訓練台。
- 兩個以上其他品牌的 FTMS 訓練台。
- 不同韌體或不同年代裝置。
- 一組獨立心率帶。
- 一組功率計或踏頻感測器。
- 缺少 Simulation 或 ERG 的降級情境。

每個型號需記錄：

```text
品牌：
型號：
韌體：
平台：
OS：
測試日期：
功率：
踏頻：
心率：
ERG：
Simulation：
控制權取得：
暫停與恢復：
斷線重連：
90 分鐘穩定性：
已知限制：
```

只有通過對應測試的型號，才能列入官方相容清單。

---

# 5. 騎乘模擬與訓練系統

## 5.1 Simulation Loop

```text
BLE Gateway
    ↓ 帶時間戳的非同步資料
Sample Buffer
    ↓
Sensor Fusion / Validation
    ↓
Fixed-step Simulation（建議 20 Hz）
    ├── Physics
    ├── Training State
    ├── NPC State
    ├── Drafting
    └── Route Progress
    ↓
Immutable Render Snapshot
    ↓
Renderer（30／60 FPS 插值）
```

| 系統 | 更新頻率 |
|---|---:|
| BLE | 依裝置通知頻率 |
| 物理模擬 | 固定 20 Hz |
| NPC 高階行為 | 2–10 Hz |
| 近景角色動畫 | 30–60 Hz |
| 遠景角色動畫 | 5–20 Hz |
| HUD 數值 | 5–10 Hz |
| 訓練計算 | 1 Hz 標準化資料 |
| 存檔 checkpoint | ≤ 5 秒 |
| 圖形渲染 | 30／60 FPS |

使用 monotonic clock。若主執行緒長時間停頓，必須透過時間戳與資料緩衝恢復，不允許一次性補算大量過期控制命令。

---

## 5.2 虛擬騎乘物理

初版採一維道路動力模型，橫向位置由路徑與 NPC 行為控制。

主要變數：

- 使用者體重。
- 車重。
- 真實功率。
- 風阻係數 CdA。
- 滾動阻力 Crr。
- 坡度。
- 空氣密度。
- 傳動效率。
- Drafting 風阻修正。

基本模型：

\[
F_{gravity} = mg\sin(\theta)
\]

\[
F_{rolling} = C_{rr}mg\cos(\theta)
\]

\[
F_{aero} =
\frac{1}{2}\rho C_dA v_{air}|v_{air}|
\]

\[
m\frac{dv}{dt}
=
F_{drive}
-
F_{gravity}
-
F_{rolling}
-
F_{aero}
\]

正常速度下：

\[
F_{drive}=\frac{\eta P}{v}
\]

低速起步需使用受限驅動力或能量積分方法，避免除以零及非物理瞬間加速。

### 重要規則

- 遊戲速度由真實功率與模型計算。
- 不直接使用訓練台回報速度決定遊戲位移。
- 訓練台回報速度可保留供診斷。
- ERG 模式不因道路突然變坡而覆蓋課表瓦數。
- Simulation 模式坡度由路線決定。
- 坡度難度調整只改變訓練台阻力感受時，必須明確說明是否影響虛擬物理。
- 停止踩踏後允許自然滑行。
- 坡道、路面、風阻參數有版本號，避免歷史紀錄失去可比性。

---

## 5.3 Drafting 系統

單車集團為主要 drafting 對象。

```text
前方騎士距離
    +
橫向偏移
    +
相對速度
    +
前方隊伍密度
    ↓
Drafting Factor
    ↓
虛擬空氣阻力修正
```

初始遊戲平衡參數：

| 條件 | 效果 |
|---|---|
| 前方 0–2 m | 最大風阻減免候選區 |
| 2–6 m | 逐漸衰減 |
| 6–10 m | 微弱效果 |
| >10 m | 無效果 |
| 橫向偏移 >1.5 m | 快速衰減 |
| 最大減免 | 初始限制為風阻部分的 30% |

這是遊戲模型，不宣稱等同真實空氣力學測量。

限制：

- 不對總阻力直接打七折。
- ERG 下不降低課表目標瓦數。
- 路跑者、行人、宗教隊伍不提供 drafting。
- 機車不作為可鼓勵追逐的風阻來源。
- 不在騎士視覺上鼓勵危險貼車。

---

## 5.4 訓練功能範圍

| 功能 | MVP | v1.0 |
|---|---|---|
| 即時功率／踏頻／心率 | ✓ | ✓ |
| 3 秒平均功率 | ✓ | ✓ |
| 功率區間 | ✓ | ✓ |
| FTP 手動設定 | ✓ | ✓ |
| ERG 間歇課表 | ✓ | ✓ |
| Simulation 自由騎 | ✓ | ✓ |
| NP／IF／TSS | ✓ | ✓ |
| 功率曲線 | 基礎 | 完整 |
| 訓練計畫 | — | ✓ |
| FTP 測試流程 | — | ✓ |
| 幽靈車手 | — | ✓ |
| 成就 | 基礎 | ✓ |
| FIT 匯出 | 選配 | ✓ |
| CSV 匯出 | ✓ | ✓ |
| Strava 直接同步 | — | 後續 |
| 自動適應式教練 | — | 後續 |

---

## 5.5 訓練數據計算

### 標準化資料

統一為 1 Hz 功率時間序列。

- 有效 0 W 必須保留。
- 缺失資料不得自動當作 0 W。
- 每筆資料具 quality flag。
- 暫停時間與騎乘時間分開儲存。
- 重採樣採時間加權方式。
- 不跨長時間資料缺口建立虛假的連續區間。

### Normalized Power

對完整有效區段，以 30 秒移動平均功率計算：

\[
NP =
\left(
\frac{1}{N}
\sum_{i=1}^{N}
\bar{P}_{30s,i}^{4}
\right)^{1/4}
\]

### Intensity Factor

\[
IF = \frac{NP}{FTP}
\]

### Training Stress Score

\[
TSS =
\frac{t \times NP \times IF}
{FTP \times 3600}
\times 100
\]

其中 \(t\) 為符合計算規則的有效騎乘秒數。

### 邊界規則

- 少於 30 秒有效連續資料：NP 顯示資料不足。
- FTP 未設定：IF、TSS 顯示不可計算。
- 長資料缺口：分段計算，禁止移動視窗跨越缺口。
- 資料完整度低於 95%：報表顯示低可信度及缺失比例。
- 每次騎乘保留當時 FTP Snapshot。
- 算法版本寫入紀錄。
- 不因日後修改 FTP 自動覆寫歷史結果。
- 與第三方平台存在算法差異時，提供說明。

NP、IF、TSS 的商標及產品顯示名稱須進行商業使用審查；必要時採中性名稱並保留清楚算法說明。

### Golden Test

| 輸入 | 預期 |
|---|---|
| FTP 200 W，固定 200 W，60 分鐘 | NP 200、IF 1、TSS 100 |
| FTP 200 W，固定 100 W，60 分鐘 | NP 100、IF 0.5、TSS 25 |
| FTP 200 W，固定 200 W，30 分鐘 | NP 200、IF 1、TSS 50 |
| 全程 0 W，資料有效 | NP 0、IF 0、TSS 0 |
| 20 秒短騎乘 | NP 不可計算 |
| 60 秒資料中斷 | 不得跨缺口平滑 |

所有核心計算需另由獨立參考實作比對。

---

## 5.6 功率曲線

支援最佳持續平均功率：

```text
1s / 5s / 10s / 15s / 30s
1m / 2m / 3m / 5m / 8m
10m / 12m / 20m / 30m
45m / 60m / 90m
```

顯示：

- 本次騎乘。
- 最近 42 天。
- 最近 90 天。
- 歷史最佳。
- W。
- W/kg。
- 與上次相同課表比較。

跨裝置比較時保留功率來源資訊。

---

## 5.7 課表 DSL

課表以 JSON 定義，不將內容寫死在程式碼。

```json
{
  "id": "workout.sweetspot.001",
  "version": 1,
  "name": "甜蜜區入門",
  "mode": "erg",
  "steps": [
    {
      "type": "ramp",
      "durationSec": 600,
      "fromFtp": 0.5,
      "toFtp": 0.75
    },
    {
      "type": "repeat",
      "count": 3,
      "steps": [
        {
          "type": "steady",
          "durationSec": 480,
          "targetFtp": 0.9
        },
        {
          "type": "steady",
          "durationSec": 240,
          "targetFtp": 0.5
        }
      ]
    },
    {
      "type": "ramp",
      "durationSec": 300,
      "fromFtp": 0.6,
      "toFtp": 0.4
    }
  ]
}
```

必須具備：

- JSON Schema 驗證。
- 最大總時間限制。
- 重複次數及巢狀深度限制。
- 強度上下限。
- 瓦數四捨五入至裝置支援增量。
- 暫停、恢復、略過。
- 強度微調。
- 過高目標警告。
- 課表內容版本管理。

訓練計畫在 v1.0 由有實務經驗的自行車教練或合格專業人士審查，不直接採用未驗證的 AI 課表作付費內容。

---

# 6. 世界、角色與台灣文化系統

## 6.1 道路架構

世界採「固定路線 + Spline 道路 + Chunk 串流」。

```text
Route
 ├── Road Spline
 ├── Elevation Profile
 ├── Lane Definitions
 ├── District Definitions
 ├── Landmark Slots
 ├── NPC Spawn Zones
 ├── Event Timeline
 ├── Audio Zones
 └── Streaming Chunks
```

### 區塊設計

| 項目 | 初始值 |
|---|---:|
| Chunk 長度 | 50–100 m |
| 前方預載 | 300–500 m |
| 後方保留 | 80–150 m |
| 遠

<!-- 續寫段（輸出上限截斷後續接） -->

景代理（Far Proxy） | 500–2,000 m |
| Chunk 卸載方式 | 非同步卸載，延遲釋放資源 |
| 載入優先序 | 移動方向 > 鄰近區域 > 遠景 |
| LOD 層級 | LOD0–LOD3 + Impostor |
| 碰撞載入範圍 | 玩家周圍 100–200 m，依速度動態調整 |
| Chunk 狀態保存 | 僅保存與初始狀態的差異（Delta） |
| 記憶體管理 | Shared Asset + Reference Counting + Object Pool |
| 原點漂移處理 | Floating Origin / World Origin Rebasing |
| 載入失敗策略 | 保留低解析代理，背景重試 |

### Chunk 生命週期

```mermaid
stateDiagram-v2
    [*] --> Unloaded
    Unloaded --> Queued: 進入預載範圍
    Queued --> Loading: 取得載入額度
    Loading --> Resident: 資源載入完成
    Resident --> Active: 進入啟用範圍
    Active --> Resident: 離開啟用範圍
    Resident --> Evicting: 超出保留範圍
    Evicting --> Unloaded: 完成釋放
    Evicting --> Resident: 玩家折返且尚未釋放
    Loading --> Failed: 載入失敗
    Failed --> Queued: 排程重試
    Failed --> Unloaded: 取消載入
```

每個 Chunk 必須具有獨立識別碼、資源清單、空間邊界與版本資訊，不得依賴場景中的臨時物件名稱作為持久化索引。

```typescript
interface ChunkDescriptor {
    id: string;
    version: number;

    bounds: Bounds;
    neighbors: string[];

    geometry: AssetReference[];
    collision: AssetReference[];
    vegetation: AssetReference[];
    props: AssetReference[];
    farProxy: AssetReference;

    spawnPoints: SpawnPoint[];
    triggers: TriggerDefinition[];

    dependencies: string[];
    estimatedMemoryMB: number;
}
```

### 動態預載策略

固定距離僅作為初始設定。正式版本應根據玩家速度、儲存裝置吞吐量、實際載入時間及剩餘記憶體調整。

```text
PreloadDistance =
    clamp(
        CurrentSpeed × P95ChunkLoadTime
        + SafetyDistance,
        MinPreloadDistance,
        MaxPreloadDistance
    )
```

其中：

- `CurrentSpeed`：當前移動速度，單位 m/s。
- `P95ChunkLoadTime`：最近一段時間內 Chunk 載入至可使用的 P95 秒數。
- `SafetyDistance`：避免瞬間加速、轉向或 I/O 波動造成載入不及。
- `MinPreloadDistance`：最低預載距離。
- `MaxPreloadDistance`：受目標平台記憶體預算限制的最大預載距離。

玩家高速移動時，優先確保地形、道路或主要通行面與必要碰撞可用，再逐步補齊物件、植被、陰影與裝飾細節。

若玩家可能在碰撞完成載入前抵達某區域，系統必須提前限制可進入範圍，不能僅依靠遠景代理維持視覺連續性。

### 載入優先級

| Priority | 資源 | 是否允許延遲 |
|---|---|---|
| P0 | 主要通行面、地形碰撞、必要阻擋體 | 否 |
| P1 | 地形 Mesh、主要建築、關鍵互動物件 | 極短時間 |
| P2 | 一般場景物件、主要植被 | 是 |
| P3 | 小型裝飾、次要植被、局部特效 | 是 |
| P4 | 高解析貼圖、非必要遠景細節 | 是 |

### Chunk 製作規範

1. 相鄰 Chunk 的地形邊界必須共用可驗證的接縫資料。
2. 跨 Chunk 物件必須指定唯一 Owner，避免重複生成。
3. 靜態場景資料與執行期狀態分離。
4. 不允許 Chunk 之間建立未受管理的直接物件引用。
5. 共用材質、貼圖、Mesh 必須透過共用資源層管理。
6. Chunk 卸載前必須完成狀態同步或確認無須保存。
7. 載入、啟用與卸載均須具備每幀工作量上限。
8. 所有 Chunk 必須通過自動化接縫、依賴與記憶體預算檢查。

### 記憶體回收策略

記憶體壓力達到不同水位時，依序執行降級。

| 水位 | 觸發條件 | 處理方式 |
|---|---|---|
| Normal | < 70% 預算 | 正常運行 |
| Warning | 70–85% | 降低背景預載優先級 |
| High | 85–95% | 卸載非必要 Chunk、降低貼圖常駐等級 |
| Critical | > 95% | 停止非必要載入、回收物件池、縮減遠景 |
| Recovery | 回落至 75% 以下 | 分階段恢復畫質與預載距離 |

各水位皆以應用程式可用記憶體預算為基準，而非裝置實體記憶體總量。

---

## 美術管線（Art Pipeline）

### 1. 美術方向與核心原則

美術製作優先順序：

```text
視覺辨識度
    > 空間可讀性
    > 整體風格一致性
    > 執行期效能
    > 單一物件精細度
```

採用可重複組裝的模組化資產系統，而非每個場景獨立製作完整資產。

核心原則：

- 以原創視覺語言建立辨識度。
- 優先建立完整的材質庫與模組件庫。
- 透過比例、輪廓、色彩與光影區分區域。
- 避免依賴高面數或超高解析貼圖支撐美術品質。
- 所有正式資產均須符合目標平台效能規範。
- 美術來源檔與遊戲執行資產分離管理。
- AI 生成內容不得繞過授權、品質與技術驗收。

### 2. 資產製作流程

```mermaid
flowchart TD
    A[Art Direction] --> B[Concept / Reference Board]
    B --> C[Blockout]
    C --> D[In-engine Scale Review]
    D --> E[Modeling]
    E --> F[UV / Baking]
    F --> G[Texturing / Material]
    G --> H[LOD / Collision]
    H --> I[Export]
    I --> J[Automated Validation]
    J --> K{Pass?}
    K -->|No| E
    K -->|Yes| L[Engine Import]
    L --> M[Lighting / Scene Review]
    M --> N[Performance Review]
    N --> O[Approved Asset Library]
```

### 3. 建議工具鏈

| 工序 | 主要工具 | 替代工具 |
|---|---|---|
| 概念設計 | Photoshop / Krita | Clip Studio Paint |
| 3D 建模 | Blender | Maya / 3ds Max |
| 高模雕刻 | Blender Sculpt | ZBrush |
| 程序化建模 | Blender Geometry Nodes | Houdini |
| 材質製作 | Substance 3D Painter | Blender / ArmorPaint |
| 程序化材質 | Substance 3D Designer | Material Maker |
| 貼圖處理 | ImageMagick | Python / Pillow |
| 資產驗證 | Python + Blender CLI | 引擎 Editor Script |
| 版本控制 | Git + Git LFS | Perforce |
| 自動化建置 | GitHub Actions / Self-hosted Runner | Jenkins |
| 文件管理 | Markdown + Mermaid | Notion |
| 任務追蹤 | GitHub Projects | Linear / Jira |

工具選擇以團隊既有熟悉度與自動化整合能力優先，不要求所有成員使用相同 DCC 軟體，但正式輸出格式與驗收標準必須統一。

### 4. 資產目錄結構

```text
/ArtSource
    /Concept
    /Characters
    /Environment
        /Architecture
        /Terrain
        /Vegetation
        /Road
        /Props
    /Materials
    /Textures
    /Animation
    /VFX
    /UI

/GameAssets
    /Shared
        /Materials
        /Textures
        /Shaders
        /Meshes
    /Environment
        /Modules
        /Props
        /Vegetation
        /Landmarks
    /Characters
    /Animation
    /VFX
    /UI
    /World
        /Chunks
        /Proxies
        /Lighting

/Tools
    /Exporters
    /Importers
    /Validators
    /Generators

/AssetRegistry
    /Manifests
    /Licenses
    /Budgets
    /Reports
```

### 5. 命名規則

```text
<Type>_<Category>_<Name>_<Variant>_<LOD>
```

範例：

```text
SM_Env_Rock_A_LOD0
SM_Env_Rock_A_LOD1
SM_Arch_Wall_02_LOD0
SM_Prop_Bench_B_LOD0

T_Env_Rock_A_BC
T_Env_Rock_A_N
T_Env_Rock_A_ORM

M_Env_Rock_Master
MI_Env_Rock_Wet

VFX_Env_Dust_A
SFX_Env_Wind_Light_01

CH_Region01_0042
```

| Prefix | 類型 |
|---|---|
| SM | Static Mesh |
| SK | Skinned Mesh |
| T | Texture |
| M | Master Material |
| MI | Material Instance |
| AN | Animation |
| VFX | Visual Effect |
| SFX | Sound Effect |
| UI | UI Asset |
| CH | World Chunk |
| PF | Prefab / 可重用組合物件 |

技術識別碼一律使用 ASCII，顯示名稱及在地化文字另由資料表管理。

### 6. Mesh 預算

以下為初始製作預算，實際上限須在 Vertical Slice 階段以目標硬體測試重新校準。

| 資產類型 | LOD0 | LOD1 | LOD2 | LOD3 |
|---|---:|---:|---:|---:|
| 主角／主要可操作物件 | 30–60k | 15–30k | 5–12k | 1–3k |
| 一般角色 | 15–30k | 8–15k | 3–6k | 1k |
| 大型地標 | 30–80k | 15–40k | 5–15k | Proxy |
| 一般建築模組 | 2–10k | 1–5k | 300–1k | Proxy |
| 大型植被 | 3–10k | 1–4k | 200–800 | Billboard |
| 一般場景物件 | 500–5k | 200–2k | 50–500 | Cull |
| 小型裝飾物 | 50–500 | 20–200 | Cull | Cull |

單位為 Triangles。

預算不只考量三角面數，也必須同時追蹤：

- Material Slot 數量。
- Draw Call。
- Shader Variant。
- Alpha Overdraw。
- Shadow Casting Cost。
- Skinning Cost。
- Texture Residency。
- 同畫面最大實例數量。

### 7. Texture 與 Material 規範

| 類型 | 預設解析度 | 最大解析度 |
|---|---:|---:|
| 主角／主要資產 | 2K | 4K |
| 大型地標 | 2K | 4K |
| 一般建築模組 | 1K–2K | 2K |
| 一般場景物件 | 512–1K | 2K |
| 植被 | 1K | 2K |
| 小型裝飾 | 256–512 | 1K |
| UI Atlas | 1K–2K | 4K |
| 遠景代理 | 256–512 | 1K |

建議採用 PBR 工作流程：

```text
Base Color
Normal
ORM
    R = Ambient Occlusion
    G = Roughness
    B = Metallic
Emissive（Optional）
Opacity（Optional）
```

材質管理原則：

1. 優先使用 Master Material + Instance。
2. 相似資產共用 Trim Sheet、Atlas 或 Tileable Material。
3. 避免為單一物件建立獨立 Shader。
4. 非必要情況不使用透明混合。
5. 遠景材質應有簡化版本。
6. 貼圖壓縮格式依目標平台設定。
7. 由 Import Preset 自動設定色彩空間、Mipmaps 與壓縮方式。

### 8. 模組化環境製作

環境資產分為四層：

| Layer | 內容 | 製作方式 |
|---|---|---|
| Macro | 地形、天際線、大型地標 | 手工設計 + 程序化輔助 |
| Meso | 建築群、道路、主要植被 | 模組化組裝 |
| Micro | 小型物件、標誌、裝飾 | 規則式散佈 + 人工修飾 |
| Atmosphere | 光照、霧、粒子、環境音 | 區域參數驅動 |

模組件以固定網格製作，建議：

```text
Base Grid       = 1.0 m
Secondary Grid  = 0.5 m
Detail Grid     = 0.1 m
Rotation Snap   = 15° / 45° / 90°
Scale           = 1 unit : 1 m（邏輯尺度）
```

實際引擎單位由 Exporter／Importer 統一轉換。

### 9. 程序化生成與人工控制

程序化生成主要用於降低重複製作成本，不取代關卡設計。

```mermaid
flowchart LR
    A[Region Definition] --> B[Generation Rules]
    C[World Seed] --> B
    D[Asset Library] --> B
    B --> E[Generated Layout]
    E --> F[Constraint Validation]
    F --> G[Designer Override]
    G --> H[Baked Chunk Data]
```

允許程序化生成：

- 植被分布。
- 石塊與小型裝飾。
- 建築外觀變體。
- 材質與色彩變體。
- 非關鍵背景物件。
- 遠景組合。
- 次要環境音配置。

必須人工確認：

- 主要移動路線。
- 關鍵互動區域。
- 玩家視線引導。
- 地標構圖。
- 任務及事件位置。
- 重要碰撞與通行性。
- 區域之間的視覺節奏。

生成結果應可由 `WorldSeed + GeneratorVersion + RegionConfig` 重現，人工修改則以獨立 Override 資料保存。

### 10. AI 輔助美術規範

| 工作項目 | AI 適用程度 | 人工驗收 |
|---|---|---|
| 概念方向探索 | 高 | 必須 |
| 色彩配置草案 | 高 | 必須 |
| 原創材質草稿 | 中高 | 必須 |
| 道具外觀變體 | 中高 | 必須 |
| 3D Blockout | 中 | 必須 |
| 正式模型拓樸 | 低至中 | 必須 |
| UV 與烘焙 | 中 | 必須 |
| 碰撞體 | 低 | 必須 |
| 正式角色綁定 | 低至中 | 必須 |
| 資產檢查腳本 | 高 | Code Review |
| 資產分類與標記 | 高 | 抽樣驗收 |

每項正式資產應記錄：

```yaml
asset_id: SM_Env_Rock_A
source_type: original
author: environment_team
tool: Blender
license: project_owned
ai_assisted: false
source_file: ArtSource/Environment/Rock_A.blend
review_status: approved
version: 3
```

外購及第三方資產額外保留：

- 來源網址。
- 購買或取得日期。
- 授權條款。
- 商業使用限制。
- 修改與再散布限制。
- 原始授權憑證。

---

## Phase Roadmap

### 開發階段總覽

以小型核心團隊、單一主要平台、可玩的完整核心循環為初始估算基準。

```mermaid
flowchart LR
    P0[Phase 0<br/>技術驗證] --> P1[Phase 1<br/>核心原型]
    P1 --> P2[Phase 2<br/>Vertical Slice]
    P2 --> P3[Phase 3<br/>內容生產]
    P3 --> P4[Phase 4<br/>Alpha]
    P4 --> P5[Phase 5<br/>Beta]
    P5 --> P6[Phase 6<br/>Release]
```

| Phase | 預估工期 | 累計週數 | 核心成果 |
|---|---:|---:|---|
| Phase 0 | 2 週 | W01–W02 | 技術風險驗證 |
| Phase 1 | 4 週 | W03–W06 | 可操作核心原型 |
| Phase 2 | 6 週 | W07–W12 | Vertical Slice |
| Phase 3 | 10 週 | W13–W22 | 主要內容完成 |
| Phase 4 | 4 週 | W23–W26 | Feature Complete Alpha |
| Phase 5 | 4 週 | W27–W30 | Release Candidate |
| Phase 6 | 2 週 | W31–W32 | 正式交付 |

**基準工期：32 週，約 7–8 個月。**

建議額外保留 20–25% 的專案緩衝，對外承諾交付時程以 39–40 週為宜。此估算尚需透過 Phase 0、Phase 2 的實測產能校準。

### Phase 0 — Technical Spike

**目標：在大量投入內容製作之前，確認最高風險的技術假設。**

工作項目：

- [ ] 建立 Repository。
- [ ] 建立基礎專案與目錄結構。
- [ ] 鎖定引擎及主要套件版本。
- [ ] 建立可重複執行的 Build Pipeline。
- [ ] 驗證基本輸入與操作。
- [ ] 建立測試地形與通行面。
- [ ] 驗證 Chunk 非同步載入。
- [ ] 驗證高速移動時的載入行為。
- [ ] 驗證原點漂移處理。
- [ ] 建立基礎效能監控。
- [ ] 測試一組完整資產匯入流程。
- [ ] 建立核心 ADR 文件。

交付物：

```text
TechnicalSandbox
StreamingBenchmark
AssetImportPrototype
BaselinePerformanceReport
ArchitectureDecisionRecords
```

Exit Criteria：

- 可產生獨立執行檔。
- 連續移動與折返時沒有可重現的地形缺口。
- 可以載入與卸載測試 Chunk。
- 已取得目標硬體的 CPU、GPU、RAM、VRAM 基準。
- 所有 P0 技術風險均有驗證結果或替代方案。

### Phase 1 — Core Prototype

**目標：驗證核心玩法是否成立，而不是追求畫面品質。**

工作項目：

- [ ] 完成主要操作與移動系統。
- [ ] 完成鏡頭控制。
- [ ] 完成基本物理與碰撞。
- [ ] 建立核心互動介面。
- [ ] 建立遊戲狀態管理。
- [ ] 建立基礎 UI。
- [ ] 建立灰盒測試區域。
- [ ] 建立存讀檔原型。
- [ ] 完成第一版音效事件系統。
- [ ] 建立開發者除錯工具。
- [ ] 進行第一輪外部操作測試。

Exit Criteria：

- 玩家無須使用 Editor 即可體驗核心循環。
- 核心操作可連續進行至少 15 分鐘。
- 主要狀態轉換無阻斷性錯誤。
- 至少完成一次以新玩家為對象的可用性測試。
- 確認哪些功能保留、重做或移出 MVP。

### Phase 2 — Vertical Slice

**目標：完成一小段具有正式產品品質、可代表最終體驗的內容。**

建議範圍：

| 項目 | 最低交付範圍 |
|---|---|
| 可玩內容 | 10–20 分鐘 |
| 正式環境 | 1 個完整代表區域 |
| 場景串流 | 至少 10 個連續 Chunk |
| 核心玩法 | 完整閉環 |
| 正式美術 | 一套完整環境模組 |
| 地標 | 1–2 個 |
| UI | 主要流程完整 |
| 音效 | 操作、環境、事件回饋 |
| 存檔 | 可保存並恢復主要進度 |
| 效能 | 達到正式目標的可接受範圍 |

工作項目：

- [ ] 完整串接所有主要系統。
- [ ] 正式美術資產替換代表區域灰盒。
- [ ] 完成第一次完整光照與後處理。
- [ ] 建立資產品質驗證工具。
- [ ] 完成代表性場景效能分析。
- [ ] 建立正式存檔 Schema。
- [ ] 完成基本設定選單。
- [ ] 進行第二輪玩家測試。
- [ ] 計算單位內容製作成本。

Gate Review：

```text
核心玩法是否成立？
    ├── 否 → 回到 Phase 1 調整
    └── 是
        ├── 技術成本是否可控？
        │   ├── 否 → 降低技術或內容規模
        │   └── 是
        │       ├── 內容產能是否足夠？
        │       │   ├── 否 → 精簡範圍或增加資源
        │       │   └── 是 → 進入 Phase 3
```

Phase 2 是整體專案最重要的 Go / No-Go 決策點。

在通過此階段之前，不建議大量採購資產、製作全部世界內容或投入大規模行銷。

### Phase 3 — Production

**目標：使用已驗證的管線量產正式內容。**

工作項目：

- [ ] 製作剩餘環境區域。
- [ ] 補齊主要場景模組。
- [ ] 補齊主要互動內容。
- [ ] 完成所有必要玩法變體。
- [ ] 完成主要 UI。
- [ ] 完成音效及音樂整合。
- [ ] 完成存檔版本遷移機制。
- [ ] 完成主要設定選項。
- [ ] 完成在地化基礎設施。
- [ ] 定期進行完整流程測試。
- [ ] 每週執行效能回歸測試。

建議採用雙週 Sprint：

| Sprint | 製作重點 |
|---|---|
| S01 | 環境模組擴充、工具穩定 |
| S02 | 第一批正式區域與互動內容 |
| S03 | 第二批正式區域與玩法變體 |
| S04 | 剩餘內容、UI、音效整合 |
| S05 | 全流程串接與內容缺口修補 |

Exit Criteria：

- Must Have 內容全部進入正式 Build。
- 主要流程可由起點運行至預定終點。
- 不再需要新的核心架構。
- 未完成項目主要為調校、修正與品質提升。
- 已建立完整的 Known Issues 清單。

### Phase 4 — Alpha

**目標：Feature Complete、Content Complete。**

- [ ] 凍結新增主要功能。
- [ ] 凍結主要內容範圍。
- [ ] 完成所有主要流程。
- [ ] 完成存檔相容性測試。
- [ ] 修正阻斷性錯誤。
- [ ] 完成長時間運行測試。
- [ ] 完成主要操作裝置測試。
- [ ] 進行外部 Alpha Playtest。
- [ ] 執行完整資產授權稽核。
- [ ] 建立正式發行 Checklist。

Alpha 後新增需求原則：

```text
新增一項同等規模需求
    = 移除一項既有需求
    或正式增加工期與預算
```

### Phase 5 — Beta

**目標：達到可發布品質。**

- [ ] 效能優化。
- [ ] 記憶體優化。
- [ ] Shader 預熱與卡頓改善。
- [ ] Chunk Streaming 壓力測試。
- [ ] UI／UX 修正。
- [ ] 音量與操作手感調校。
- [ ] 在地化校對。
- [ ] 安裝、更新、解除安裝測試。
- [ ] 存檔異常恢復測試。
- [ ] 最低規格硬體測試。
- [ ] 發行包與正式設定驗證。
- [ ] Release Candidate 建置。

### Phase 6 — Release

**目標：交付可安裝、可維護、可回復的正式版本。**

- [ ] 發行版本鎖定。
- [ ] Release Branch 建立。
- [ ] 完成最終 Smoke Test。
- [ ] 完成正式建置。
- [ ] 完成商店素材與產品說明。
- [ ] 完成版本標記與建置封存。
- [ ] 完成必要第三方聲明。
- [ ] 建立錯誤回報管道。
- [ ] 建立 Hotfix 流程。
- [ ] 建立發行後維護清單。

---

## Agent 任務拆解

### 1. Agent 組織架構

採用單一架構治理、多個專業 Agent 平行執行、人工負責最終裁決的模式。

```mermaid
flowchart TD
    H[Human Product Owner] --> A00[A00 Lead / Orchestrator]

    A00 --> A01[A01 Architecture]
    A00 --> A02[A02 Core Gameplay]
    A00 --> A03[A03 World Streaming]
    A00 --> A04[A04 Rendering]
    A00 --> A05[A05 Art Pipeline]
    A00 --> A06[A06 Content]
    A00 --> A07[A07 UI / UX]
    A00 --> A08[A08 Audio]
    A00 --> A09[A09 Persistence]
    A00 --> A10[A10 QA]
    A00 --> A11[A11 Build / DevOps]
    A00 --> A12[A12 Documentation]

    A01 --> R[Interface Registry]
    R --> A02
    R --> A03
    R --> A04
    R --> A07
    R --> A09

    A10 --> G[Integration Gate]
    A11 --> G
    G --> H
```

Agent 是邏輯職責，不代表必須同時啟動 13 個獨立模型實例。

初期建議同時運行 3–5 個 Agent，依任務依賴及人工 Review 能力調整。

### 2. Agent 職責

| ID | Agent | 核心責任 | 主要交付物 |
|---|---|---|---|
| A00 | Lead / Orchestrator | 任務排程、依賴、整合與風險 | Backlog、Sprint Plan |
| A01 | Architecture | 系統邊界、介面、資料契約 | ADR、Interfaces |
| A02 | Core Gameplay | 操作、玩法、狀態轉換 | Gameplay Modules |
| A03 | World Streaming | Chunk、LOD、載入與卸載 | Streaming Runtime |
| A04 | Rendering | 光照、材質、畫質與效能 | Rendering Presets |
| A05 | Art Pipeline | 匯出、匯入與資產驗證 | Editor Tools |
| A06 | Content | 場景配置、資料與生成規則 | Content Data |
| A07 | UI / UX | HUD、選單、設定與操作流程 | UI Modules |
| A08 | Audio | 音效事件、Mixer、環境音 | Audio Integration |
| A09 | Persistence | 存檔、版本遷移、狀態恢復 | Save System |
| A10 | QA | 自動化測試、回歸與重現 | Test Suites |
| A11 | Build / DevOps | CI、建置、版本管理 | Build Pipeline |
| A12 | Documentation | 文件同步、API、操作手冊 | Technical Docs |

### 3. Repository Ownership

```text
/Runtime/Core              A01
/Runtime/Gameplay          A02
/Runtime/World             A03
/Runtime/Rendering         A04
/Runtime/UI                A07
/Runtime/Audio             A08
/Runtime/Persistence       A09

/Editor/ArtPipeline        A05
/Editor/WorldTools         A03 + A05

/Content                   A06
/Tests                     A10
/Build                     A11
/Docs                      A12

/Contracts                 A01
/Config                    A00 + A01
```

任何跨 Owner 修改均須在任務開始前明確標示。

不得由不同 Agent 同時直接修改：

- 引擎全域專案設定。
- 套件鎖定檔。
- 共用資料 Schema。
- 核心介面定義。
- 同一個二進位場景檔。
- 同一個大型美術來源檔。
- 正式發行設定。

### 4. 任務輸入格式

每個任務都應具備明確的範圍、依賴與可驗收條件。

```yaml
task_id: WORLD-003
title: Implement asynchronous chunk loading
owner: A03

phase: 0
priority: P0

objective:
  Load chunk resources asynchronously
  without blocking the main gameplay loop.

inputs:
  - Contracts/IWorldStreamer
  - Contracts/ChunkDescriptor
  - Config/StreamingSettings

allowed_paths:
  - Runtime/World/
  - Tests/World/

dependencies:
  - ARCH-002
  - BUILD-001

constraints:
  - No synchronous disk IO during gameplay
  - No direct dependency on UI
  - Respect per-frame activation budget
  - Support cancellation

deliverables:
  - Implementation
  - Unit tests
  - Integration test
  - Benchmark report

acceptance_criteria:
  - Load 20 sequential chunks
  - Handle reverse traversal
  - Release obsolete resources
  - No missing critical collision
  - No unhandled exception

requires_human_review: true
```

### 5. 任務輸出格式

```yaml
task_id: WORLD-003
status: ready_for_review

changed_files: []
new_dependencies: []

implementation_summary: ""

tests:
  passed: []
  failed: []
  not_run: []

performance:
  baseline: null
  result: null
  test_environment: null

known_limitations: []
risks: []
follow_up_tasks: []

contract_changes: false
migration_required: false
```

未實際執行的測試不得標示為通過；沒有測量的效能欄位必須保持 `null` 或明確標註 `not_measured`。

### 6. 初始 Backlog

#### Epic A — Foundation

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| ARCH-001 | 建立模組邊界 | A01 | — | P0 |
| ARCH-002 | 定義核心介面 | A01 | ARCH-001 | P0 |
| ARCH-003 | 定義遊戲狀態機 | A01 | ARCH-002 | P0 |
| BUILD-001 | 建立可重複建置流程 | A11 | — | P0 |
| BUILD-002 | 建立 CI | A11 | BUILD-001 | P0 |
| QA-001 | 建立測試框架 | A10 | BUILD-001 | P0 |
| DOC-001 | 建立 ADR 與規範 | A12 | ARCH-001 | P1 |

#### Epic B — Gameplay

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| GAME-001 | 輸入抽象層 | A02 | ARCH-002 | P0 |
| GAME-002 | 核心移動控制 | A02 | GAME-001 | P0 |
| GAME-003 | 鏡頭系統 | A02 | GAME-002 | P0 |
| GAME-004 | 基礎互動介面 | A02 | ARCH-002 | P0 |
| GAME-005 | 核心循環串接 | A02 | GAME-002、004 | P0 |
| GAME-006 | 操作參數資料化 | A02 | GAME-002 | P1 |
| GAME-007 | 開發者除錯模式 | A02 | GAME-005 | P1 |

#### Epic C — World

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| WORLD-001 | Chunk Descriptor | A03 | ARCH-002 | P0 |
| WORLD-002 | Chunk 空間索引 | A03 | WORLD-001 | P0 |
| WORLD-003 | 非同步載入 | A03 | WORLD-002 | P0 |
| WORLD-004 | 卸載與資源回收 | A03 | WORLD-003 | P0 |
| WORLD-005 | 動態預載 | A03 | WORLD-003 | P0 |
| WORLD-006 | Floating Origin 驗證 | A03 | WORLD-002 | P0 |
| WORLD-007 | Far Proxy | A03、A04 | WORLD-003 | P1 |
| WORLD-008 | Chunk Editor | A03、A05 | WORLD-001 | P1 |
| WORLD-009 | Chunk 狀態差異保存 | A03、A09 | SAVE-002 | P1 |
| WORLD-010 | 高速穿越測試 | A10 | WORLD-004、005 | P0 |

#### Epic D — Art & Rendering

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| ART-001 | 資產命名與輸出規範 | A05 | — | P0 |
| ART-002 | Blender Exporter | A05 | ART-001 | P1 |
| ART-003 | Import Preset | A05 | ART-001 | P0 |
| ART-004 | Mesh／Texture Validator | A05 | ART-003 | P1 |
| ART-005 | 第一套環境模組 | A06 | ART-001 | P0 |
| RENDER-001 | 基礎 Rendering Profile | A04 | BUILD-001 | P0 |
| RENDER-002 | Master Material | A04 | ART-003 | P0 |
| RENDER-003 | LOD 規則 | A04 | ART-005 | P1 |
| RENDER-004 | 畫質預設 | A04 | RENDER-001 | P1 |
| RENDER-005 | GPU Benchmark | A04、A10 | RENDER-001 | P0 |

#### Epic E — Persistence

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| SAVE-001 | Save Schema | A09 | ARCH-002 | P0 |
| SAVE-002 | 序列化與反序列化 | A09 | SAVE-001 | P0 |
| SAVE-003 | 原子寫入與備份 | A09 | SAVE-002 | P0 |
| SAVE-004 | 版本遷移 | A09 | SAVE-002 | P1 |
| SAVE-005 | 異常恢復測試 | A10 | SAVE-003 | P0 |
| SAVE-006 | 自動存檔排程 | A09 | SAVE-003 | P1 |

#### Epic F — Presentation

| Task ID | 任務 | Owner | 依賴 | 優先級 |
|---|---|---|---|---|
| UI-001 | UI Navigation | A07 | ARCH-002 | P0 |
| UI-002 | 基礎 HUD | A07 | UI-001 | P0 |
| UI-003 | 暫停與設定 | A07 | UI-001 | P1 |
| UI-004 | 讀取及錯誤狀態 | A07 | WORLD-003 | P1 |
| AUDIO-001 | Audio Event Interface | A08 | ARCH-002 | P1 |
| AUDIO-002 | 核心操作音效 | A08 | AUDIO-001 | P1 |
| AUDIO-003 | 區域環境音 | A08 | WORLD-001 | P2 |

### 7. Agent 執行順序

```text
Wave 0
├── A01：架構與契約
├── A11：Repository / Build
├── A05：資產規範
└── A12：文件骨架

Wave 1
├── A02：輸入與主要操作
├── A03：Chunk 資料結構
├── A04：渲染基準
├── A09：存檔 Schema
└── A10：測試框架

Wave 2
├── A02：核心玩法
├── A03：載入與卸載
├── A05：資產驗證工具
├── A06：代表性環境
└── A07：基礎 UI

Wave 3
├── A08：音效整合
├── A09：存檔整合
├── A04：效能優化
├── A10：整合測試
└── A11：獨立執行檔

Wave 4
├── 全系統整合
├── Vertical Slice
├── 人工遊玩驗收
└── Go / No-Go Review
```

### 8. Agent 協作規則

1. 每次任務只處理一個可驗收目標。
2. 每個 Agent 使用獨立 Branch 或 Worktree。
3. 先合併 Interface，再合併 Implementation。
4. 不允許未經核准增加正式依賴套件。
5. 不允許以臨時 Mock 掩蓋正式功能缺失。
6. 不允許自行降低驗收門檻。
7. 不允許為使測試通過而刪除有效測試。
8. 跨模組介面變更必須建立 ADR 或 Change Request。
9. A00 不直接代替 A10 宣告品質合格。
10. 最終 Merge、Release、授權及產品方向由人工決策。

### 9. 人工不可委派的職責

| 職責 | 原因 |
|---|---|
| 核心玩法判斷 | 必須由實際體驗確認 |
| 操作手感裁決 | 不能僅以程式測試取代 |
| 美術方向鎖定 | 涉及整體視覺與產品定位 |
| 資產授權確認 | 涉及法律與商業責任 |
| 範圍增減 | 直接影響成本與交付日期 |
| 核心依賴採用 | 涉及長期維護與相容性 |
| 正式發行 | 涉及產品與營運責任 |
| 最終驗收 | 必須對實際 Build 負責 |

---

## 成本估算

### 1. 估算前提

- 單一主要發行平台。
- 核心開發期 32 週。
- 第一版以本機運行為主。
- 不含大規模多人連線基礎設施。
- 不含大型原創影像製作。
- 使用既有遊戲引擎及成熟工具。
- 美術以模組化製作、原創內容與合法授權資產混合。
- Agent 用於提高工程、工具、文件及測試產能。
- 金額以新台幣（NTD）估算。
- 以下為規劃預算，不代表實際廠商報價。

### 2. 開發模式比較

| 模式 | 人力 | 預估工期 | 預估總成本 |
|---|---|---:|---:|
| A：個人開發 + Agent | 1 人 | 12–20 個月 | 20–80 萬（不含自身薪資） |
| B：小型核心團隊 | 2–3 人 | 8–12 個月 | 220–500 萬 |
| C：完整小型團隊 | 4–6 人 | 7–10 個月 | 450–950 萬 |
| D：擴充製作團隊 | 7–10 人 | 6–10 個月 | 850–1,800 萬以上 |

實際成本受內容總量、角色動畫需求、平台數量、美術精度與外包比例影響。增加 Agent 數量不等同於同比例縮短開發時程。

### 3. 建議基準團隊

| 角色 | 投入比例 |
|---|---:|
| Technical Lead / Gameplay Engineer | 1.0 FTE |
| World / Tools Engineer | 1.0 FTE |
| Environment / Technical Artist | 1.0 FTE |
| Game Designer / Producer | 0.5 FTE |
| UI / Audio / QA | 0.5 FTE |
| 合計 | 4.0 FTE |

部分角色可由同一人兼任，音樂、特定動畫與集中式 QA 可採外包。

### 4. 人力成本

以 8 個月、含雇主負擔與基本管理成本的月均成本估算。

| 角色 | 月成本 | 投入 | 小計 |
|---|---:|---:|---:|
| Technical Lead | 150,000 | 8 個月 | 1,200,000 |
| World / Tools Engineer | 120,000 | 8 個月 | 960,000 |
| Technical Artist | 100,000 | 8 個月 | 800,000 |
| Producer / Designer | 100,000 | 4 人月 | 400,000 |
| UI / Audio / QA | 90,000 | 4 人月 | 360,000 |
| **合計** | | **32 人月** | **3,720,000** |

### 5. 非人力成本

| 項目 | 8 個月估算 |
|---|---:|
| AI Agent / API | 40,000–240,000 |
| 開發工具授權 | 20,000–120,000 |
| 美術資產採購 | 50,000–200,000 |
| 音效與音樂授權 | 20,000–120,000 |
| CI / 儲存 / 備份 | 10,000–60,000 |
| 測試硬體 | 50,000–200,000 |
| 外部 QA | 30,000–150,000 |
| 在地化 | 20,000–100,000 |
| 發行及行政 | 10,000–50,000 |
| **合計** | **250,000–1,240,000** |

不含引擎可能產生的營收分潤、平台抽成、稅務及大規模行銷費用，應依最終採用的授權方案另行核算。

### 6. 基準總預算

| 項目 | 低估 | 高估 |
|---|---:|---:|
| 人力 | 3,720,000 | 3,720,000 |
| 非人力 | 250,000 | 1,240,000 |
| 小計 | 3,970,000 | 4,960,000 |
| 20% 風險準備金 | 794,000 | 992,000 |
| **總計** | **4,764,000** | **5,952,000** |

建議正式開發預算抓 **480–600 萬元**；若須保留完整 40 週人力、額外平台移植或較高的發行後維護額度，應另增預算，避免重複將同一筆準備金作為多種用途。

### 7. AI Agent 成本控制

Agent 成本主要取決於：

```text
MonthlyAgentCost =
    InputTokenCost
    + OutputTokenCost
    + CachedContextCost
    + ToolExecutionCost
    + BuildComputeCost
    + StorageCost
```

建議分級：

| 工作類型 | 模型策略 |
|---|---|
| 系統架構、跨模組設計 | 高能力模型 |
| 複雜錯誤分析 | 高能力模型 |
| 一般功能實作 | 中高能力模型 |
| 單元測試 | 中型模型 |
| 文件整理 | 低成本模型 |
| 命名、格式、批次轉換 | 確定性腳本 |
| 資產規格驗證 | 確定性腳本 |
| CI 結果彙整 | 低成本模型 |

成本治理：

- 設定每月預算上限。
- 設定單一 Task 的 Token 與重試上限。
- 避免每個 Agent 重複讀取完整 Repository。
- 透過 Interface Manifest 提供最小必要上下文。
- 優先使用可重複執行的腳本取代重複推理。
- 連續兩次修正未收斂時轉交人工檢查。
- 以通過驗收的任務成本衡量，不以生成程式碼行數衡量。

### 8. 階段預算分配

| Phase | 預算比例 | 以 550 萬估算 |
|---|---:|---:|
| Phase 0 | 7% | 385,000 |
| Phase 1 | 12% | 660,000 |
| Phase 2 | 20% | 1,100,000 |
| Phase 3 | 30% | 1,650,000 |
| Phase 4 | 10% | 550,000 |
| Phase 5 | 9% | 495,000 |
| Phase 6 | 4% | 220,000 |
| 中央風險準備金 | 8% | 440,000 |
| **總計** | **100%** | **5,500,000** |

此表為含階段內緩衝的支出分配方式，中央風險準備金包含在總額內，不再額外疊加。

### 9. 最低成本驗證方案

若現階段目標為驗證可行性，而非直接完成商業發行，可僅批准 Phase 0–2。

最小範圍：

- 1 個代表區域。
- 1 套主要操作。
- 1 個完整玩法循環。
- 1 套正式美術方向。
- 1 套場景串流機制。
- 1 套基本存讀檔。
- 1 個可獨立執行的 Demo。

預估：

| 模式 | 期間 | 預算 |
|---|---:|---:|
| 個人開發 + Agent | 3–6 個月 | 5–25 萬，不含自身薪資 |
| 2 人小型團隊 | 3–4 個月 | 70–150 萬 |
| 4 人完整驗證團隊 | 3 個月 | 150–230 萬 |

Vertical Slice 通過後，再批准後續 Production 預算。

---

## 風險管理

### 1. 風險評級

```text
Risk Score = Probability × Impact
```

- Probability：1–5。
- Impact：1–5。

| Score | 等級 | 處理原則 |
|---|---|---|
| 20–25 | Critical | 立即處理，未解決不得通過階段 Gate |
| 12–19 | High | 指定 Owner 與明確緩解計畫 |
| 6–11 | Medium | Sprint 追蹤 |
| 1–5 | Low | 定期檢視 |

### 2. Risk Register

| ID | 風險 | P | I | Score | Owner |
|---|---|---:|---:|---:|---|
| R01 | 世界規模超出內容產能 | 5 | 5 | 25 | A00 |
| R02 | 高速移動造成載入不及 | 4 | 5 | 20 | A03 |
| R03 | 核心玩法缺乏持續吸引力 | 4 | 5 | 20 | Human |
| R04 | 場景記憶體持續增長 | 4 | 5 | 20 | A03 |
| R05 | Agent 產生不一致架構 | 4 | 4 | 16 | A01 |
| R06 | 美術品質不一致 | 4 | 4 | 16 | A05 |
| R07 | 儲存資料損毀 | 3 | 5 | 15 | A09 |
| R08 | 最低規格效能不足 | 4 | 4 | 16 | A04 |
| R09 | 第三方資產授權問題 | 3 | 5 | 15 | Human |
| R10 | 後期新增功能導致延期 | 5 | 4 | 20 | A00 |
| R11 | 引擎或套件升級造成回歸 | 3 | 4 | 12 | A11 |
| R12 | AI 使用成本失控 | 3 | 3 | 9 | A00 |
| R13 | 關鍵知識集中於單一成員 | 3 | 4 | 12 | A12 |
| R14 | 二進位資產合併衝突 | 4 | 3 | 12 | A05 |
| R15 | 程序化世界缺乏變化 | 4 | 4 | 16 | A06 |
| R16 | 大座標造成物理精度問題 | 3 | 4 | 12 | A03 |
| R17 | 多平台需求過早介入 | 3 | 5 | 15 | A00 |
| R18 | 建置流程依賴個人環境 | 3 | 4 | 12 | A11 |

以上分數為初始規劃評估，非實測事故機率。

### 3. 重大風險緩解方案

#### R01 — 世界規模失控

緩解：

- Phase 2 實際測量每個 Chunk 製作工時。
- 世界規模由產能反推，而非先鎖定最大面積。
- 以模組化環境降低重複工作。
- 優先完成高密度核心區域。
- 遠景不必全部可進入。
- 非關鍵區域可延後至後續版本。

```text
可交付 Chunk 數量 =
    可用內容製作人時
    ÷

### 殘餘風險與追蹤機制

完成緩解措施後仍無法消除的風險，應納入風險登錄表，記錄殘餘風險等級、責任人、監控指標、觸發條件及應變方案。

風險管理遵循以下原則：

- **定期複核**：於各階段驗收前重新評估風險，確認緩解措施的有效性。
- **主動升級**：當風險超出既定容忍範圍，或可能影響交付時程、成本及核心功能時，提交決策層處理。
- **明確接受**：無法於交付前消除的重大風險，須取得具決策權限者的書面接受。
- **持續追蹤**：已接受但尚未解除的風險，應移交維運團隊持續監控，不因專案結案而自動關閉。

風險管理的完成標準並非所有風險歸零，而是所有已識別的重大風險均有明確的處置結果、責任歸屬及可執行的應變方案。

---

## Definition of Done（完成定義）

Definition of Done（DoD）作為階段驗收、交付確認及專案結案的共同依據。所有完成條件均須具備可查驗的佐證，不以開發進度百分比或口頭確認替代。

### 階段級 Definition of Done

#### 通用完成條件

各階段均須滿足以下條件：

- [ ] 階段範圍內的必要交付項目已完成，並符合核定需求。
- [ ] 相關交付物已完成審查，審查意見均有處理紀錄。
- [ ] 適用的測試及驗證項目已執行，結果符合驗收標準。
- [ ] 無阻礙下一階段執行的未解決問題。
- [ ] 需求異動、架構決策及技術債已同步記錄。
- [ ] 相關文件與實際交付內容一致。
- [ ] 未完成事項已有明確的處理方式、責任人及預定完成時間。
- [ ] 階段驗收結果已取得指定負責人確認。

#### 各階段專屬完成條件

| 階段 | 完成條件 | 主要驗收依據 |
|---|---|---|
| 需求與規劃 | 核心需求、範圍邊界、優先順序及驗收標準已確認 | 需求文件、範圍清單、驗收規格 |
| 架構與設計 | 系統邊界、模組職責、資料模型、介面契約及關鍵技術選型已確立 | 架構文件、設計規格、架構決策紀錄（ADR） |
| 基礎建設 | 開發與測試環境可重建，建置、部署及基本監控流程可正常運作 | 環境配置、部署紀錄、驗證報告 |
| 功能開發 | 核定功能已實作，通過程式碼審查及單元測試 | 原始碼、審查紀錄、測試報告 |
| 系統整合 | 跨模組流程、資料一致性、外部介面及異常處理均已驗證 | 整合測試報告、介面驗證紀錄 |
| 品質驗證 | 功能、效能、安全性及可靠性符合核定標準 | 測試報告、缺陷清單、驗收紀錄 |
| 部署與上線 | 正式環境就緒，部署、回滾、備份及復原程序已驗證 | 上線檢核表、演練紀錄、部署報告 |
| 移交與結案 | 文件、權限、操作流程及維運責任已完成移交 | 移交清單、教育訓練紀錄、結案報告 |

實際執行時，應依專案既定里程碑對應上述條件。若採迭代式交付，則各迭代須滿足其適用項目。

### 專案級 Definition of Done

專案須同時滿足以下六類條件，方可視為正式完成。

#### 一、功能與業務驗收

- [ ] 所有核定的必要功能均已交付。
- [ ] 核心業務流程及例外情境已完成端對端驗證。
- [ ] 使用者驗收測試（UAT）已通過。
- [ ] 延後交付或排除的需求已取得用戶確認。

#### 二、架構與工程品質

- [ ] 實際系統架構與核定設計一致，所有偏差均有決策紀錄。
- [ ] 原始碼、設定檔及部署資源已納入版本管理。
- [ ] 系統可由受控版本重現建置及部署。
- [ ] 自動化測試及程式碼品質指標符合核定門檻。
- [ ] 無影響核心功能、資料正確性或系統穩定性的未處理缺陷。

#### 三、非功能性需求

- [ ] 效能、併發量及資源使用符合約定指標。
- [ ] 可用性、擴充性及故障復原能力已完成必要驗證。
- [ ] 備份與還原測試結果符合核定的 RPO／RTO。
- [ ] 系統於預期負載下可穩定運行。

#### 四、安全與資料治理

- [ ] 身分驗證、授權及存取控制符合設計要求。
- [ ] 敏感資料、憑證及機密設定已依規範管理。
- [ ] 資料保存、刪除及稽核機制符合適用要求。
- [ ] 安全性檢查已完成，重大問題均已修正或正式核准例外。
- [ ] 涉及資料遷移時，已完成完整性及一致性核對。

#### 五、部署與維運

- [ ] 正式環境部署成功，並通過上線後驗證。
- [ ] 日誌、監控、告警及事件通報機制正常運作。
- [ ] 回滾與災難復原程序具備可執行性。
- [ ] 維運責任、支援範圍及事件升級流程已確認。
- [ ] 約定的上線觀察期已結束，且無未解除的阻斷性問題。

#### 六、文件與正式移交

- [ ] 架構、API、資料模型及環境配置文件已更新。
- [ ] 操作手冊、部署指南及故障排除手冊已交付。
- [ ] 原始碼、帳號、權限及相關資產已完成移交。
- [ ] 技術債、殘餘風險及後續改善事項已建立追蹤清單。
- [ ] 專案交付成果已取得用戶正式驗收。

### 驗收與例外處理原則

驗收結果分為以下三類：

| 狀態 | 判定條件 | 後續處理 |
|---|---|---|
| 通過（Pass） | 所有必要條件均已滿足 | 進入下一階段或正式結案 |
| 有條件通過（Conditional Pass） | 僅存在不影響核心交付的非阻斷性事項，且已取得核准 | 依約定期限完成補正並追蹤 |
| 未通過（Fail） | 必要條件未滿足，或存在不可接受的重大問題 | 完成修正後重新驗收 |

有條件通過須記錄例外原因、影響範圍、補正措施、責任人及截止日期。涉及法規遵循、不可接受的資料損失或重大安全風險者，不得以一般例外程序豁免。

---

## 待用戶裁決事項清單

以下事項涉及業務取捨、成本投入、風險承擔或交付責任，須由用戶或具授權的決策者確認。技術團隊負責提供評估與建議，不代替用戶作出業務決策。

### 決策優先級

| 優先級 | 定義 | 裁決時點 |
|---|---|---|
| P0－阻斷性 | 未確認將影響架構方向、專案範圍或開發啟動 | 相關設計定案前 |
| P1－關鍵性 | 未確認可能造成返工、成本增加或驗收爭議 | 相關功能實作前 |
| P2－交付性 | 主要影響正式上線、維運及後續管理 | 正式驗收或上線前 |

### P0－架構與範圍決策

| 編號 | 待裁決事項 | 需確認內容 |
|---|---|---|
| DEC-001 | 首期交付範圍 | MVP 必要功能、排除項目及後續版本邊界 |
| DEC-002 | 部署模式 | 雲端、地端或混合部署，以及既有基礎設施限制 |
| DEC-003 | 預算與資源上限 | 開發預算、基礎設施成本及第三方服務費用上限 |
| DEC-004 | 系統規模 | 預期使用人數、尖峰併發量、資料量及成長預估 |
| DEC-005 | 資料與法規限制 | 資料所在地、敏感等級、合規要求及跨境限制 |
| DEC-006 | 外部系統依賴 | 必要整合對象、介面可用性及各方責任邊界 |
| DEC-007 | 身分與權限模式 | 帳號來源、角色體系、組織邊界及單一登入需求 |

### P1－實作與品質決策

| 編號 | 待裁決事項 | 需確認內容 |
|---|---|---|
| DEC-008 | 非功能性指標 | 回應時間、吞吐量、可用性及容量目標 |
| DEC-009 | 災難復原等級 | 可接受的資料損失量（RPO）與復原時間（RTO） |
| DEC-010 | 資料生命週期 | 保存期限、封存、刪除及稽核要求 |
| DEC-011 | 歷史資料遷移 | 遷移範圍、品質責任、切換方式及核對標準 |
| DEC-012 | 第三方服務採用 | 允許使用的供應商、授權條件及替代方案要求 |
| DEC-013 | 相容性範圍 | 支援的裝置、平台、瀏覽器及版本 |
| DEC-014 | 驗收門檻 | 測試覆蓋要求、缺陷容忍度及效能驗收標準 |
| DEC-015 | 需求變更機制 | 變更核准權限、成本估算及時程調整原則 |

### P2－上線與維運決策

| 編號 | 待裁決事項 | 需確認內容 |
|---|---|---|
| DEC-016 | 上線策略 | 一次性切換、分批發布或雙軌運行 |
| DEC-017 | 維護窗口 | 可接受的停機時間及版本發布時段 |
| DEC-018 | 維運責任 | 系統管理、監控、備份及事件處理的權責分工 |
| DEC-019 | 支援服務等級 | 支援時段、事件分級、回應及處理時限 |
| DEC-020 | 上線觀察期 | 觀察期限、穩定性判定及退出條件 |
| DEC-021 | 資產與權限移交 | 原始碼、環境、帳號、授權及文件的歸屬 |
| DEC-022 | 最終驗收授權 | 驗收負責人、簽核流程及正式結案條件 |

### 決策管理機制

所有待裁決事項應集中管理，並維護以下資訊：

- 決策編號與目前狀態。
- 可選方案、技術建議及影響分析。
- 決策負責人與最晚裁決日期。
- 最終決議、核准人及決議日期。
- 受影響的需求、架構、成本及交付時程。

決策狀態統一採用：

`待確認 → 評估中 → 已裁決 → 已落實`

已裁決事項若涉及架構變更，應同步更新 ADR、需求基線及相關設計文件。已落實的決策若需重新調整，須依變更管理程序重新評估。

在用戶尚未正式裁決前，文件中的建議方案、預估數值及暫定假設均不得視為已核准承諾。必要時可基於可逆的技術假設推進不受影響的工作，但不得據此執行高成本或不可逆的變更。

---

## 結語

本架構文件旨在建立從需求、設計、實作到部署與維運的一致性基準，作為各參與方進行技術決策、工作分配、品質控管及成果驗收的共同依據。

架構落地應以業務價值、系統可靠性及長期可維護性為主要考量，在符合安全與合規要求的前提下，依實際規模及資源限制選擇適當的技術方案，避免過度設計與不必要的複雜度。

後續執行應優先完成以下工作：

1. **確認決策基線**：完成 P0 事項裁決，確立專案範圍、架構限制及資源邊界。
2. **建立驗收基線**：將需求與非功能性目標轉化為可量測、可驗證的完成條件。
3. **推進分階段交付**：依里程碑執行開發與驗證，及早處理高風險及高不確定性項目。
4. **維持架構一致性**：透過版本管理、決策紀錄及定期審查，使文件持續反映系統現況。

本文件經相關決策者核准後，正式成為專案架構基線。後續修訂應保留版本歷程、變更原因及影響評估，以確保所有重大決策均可追溯。

**專案的最終完成，應以系統能夠穩定運行、滿足業務需求、通過客觀驗收，並可由指定團隊獨立維護與持續演進為準。**