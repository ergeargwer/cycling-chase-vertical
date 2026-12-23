# DEVELOPMENT-LOG — cycling-chase-vertical

## 2026-12-23 晚至 12-24 早 — 決策歷程

用戶 2026-12-24 指示「紀錄歷程」。完整版在個人知識庫
`topics/cycling-vertical-decision-log.md`，本檔記專案相關決策。

### iPad 實機驗收與背面角色（12-23 晚）

- 用戶 iPad 截圖：3D 模式 **60 FPS**，街屋 GLB 載入成功，HUD 完整
  （110W・55% FTP・19.1km/h・Z2・鶯歌老街坡度・NP/TSS）；
  當時角色仍 placeholder、道路下半部過暗。
- 派工交付 commit `3ce37e9`：背面角色 5 件（騎士、香燈腳、轎班神轎、
  路跑、集團；Banana 定裝→Meshy，100 credits，餘額 permanent 250）
  取代 placeholder，灰模頂點色分帶上色；亮度調整。測試 162/162，
  Pages https://ergeargwer.github.io/cycling-chase-vertical/?mode=3d 。

### 「好生硬」評價（12-23 22:01）

- 用戶原話「好生硬」。歸因：無骨骼動畫（程式 bobbing＝整體晃動，
  12-17 已否決）、灰模缺貼圖、場景靜態重複。
- 解法待核准：rigging＋動畫、retexture（+50 credits）、氛圍細節。
  後續併入雙模型架構文件 Phase，未單獨開工。

### Grok 取消訂閱（12-23 晚）

- 用戶指示取消，grok.com 帳單頁完成，**有效期至 2027-01-22**，
  之後不續訂。有效期內週池照常派工優先消耗。

### Myriakin 與其他引擎評估（12-24 早）

- Myriakin（駱君昊，Procedural Modeling，宣佈免費商用）未公開，
  現在不能引用；最有價值情境是場景素材生成器（若匯 GLB），
  引擎替換不成立。評估在知識庫 `topics/myriakin-engine-evaluation.md`。
- 其他引擎：**不換引擎**，維持 three.js＋Phaser 4＋PixiJS（v3）；
  Babylon.js 唯一值得 spike；程序化場景自建 TS 生成器優先。
  iPad Safari 無 Web Bluetooth，解法 Capacitor 包裝而非換引擎。
  評估在知識庫 `topics/game-engine-reference-evaluation.md`。
- 用戶共識原話：「遊戲引擎是別人開發好幾年的東西，我不覺得我能
  在短時間捏出一個類似的東西」。引擎用現成、素材用生成管線、
  系統自己寫。

### Google 模型清單與 Gemini 4 實測（12-24 早）

- Gemini API 可見 75 模型入庫知識庫
  `topics/model-operations/google-models.md`；Veo 不在清單。
- Gemini 4：**Argon 404 不可呼叫**；Carbon／Hydrogen／Neon／Helium
  可呼叫，審查合成題皆 4/4 全抓，費用約 US$0.59。
  選型：日常 Helium／Hydrogen，重大 Carbon／Neon，深度審查 Astra。

### 先進模型講架構偏好（12-24 06:59）

- 用戶喜歡先進模型先釐清需求架構、規劃步驟、寫 agent 任務與
  驗收標準（範例 ChatGPT 的 v3 GDD v0.1）。已寫入 MEMORY.md，
  複雜專案先產架構文件再派工。

### 雙模型架構文件對照（12-24 早）

- 同需求同輸入：Carbon《島嶼破風》384 行／約 15 週／USD $14.99；
  Astra《島騎 Island Ride》2,665 行／約 32 週／價格待驗證。
  合計約 US$1.38。文件 `docs/architecture-comparison/`，
  commit `fb04b36`。
- 共識：three.js＋TypeScript＋Capacitor、買斷＋DLC、骨骼動畫＋
  PBR＋量化閘門、授權 manifest、Phase 分段。
- Mia 心得：共識當地基，分歧（工期／定價／命名）待用戶裁決；
  傾向合併兩版；骨骼素材管線是最大風險，建議先 rigging 小驗證。
- 待裁決：選版或合併、15 vs 32 週、繞境命名、實機設備型號。

### 模型分工定案

- 先進模型（Astra／Carbon）講架構定驗收；Mia 指揮驗收；
  Grok／Codex 執行；Banana／Meshy 產素材。
- Mia 弱項深度推理與美術判斷；Grok 強產出量、訂閱至 2027-01-22；
  Carbon 快便宜、Astra 詳盡貴。差異是分工不是取代。
