# 派工 Brief — Cycling Chase Vertical 全新專案

你是 Grok Build，在 ~/workspace/cycling-chase-vertical/ 開發全新專案。不修改 ~/workspace/cycling-chase-game-v3/（唯讀參考）。

## 規格
- 直式畫面 9:16（540x960 邏輯解析度），訓練台前 iPad/手機直放
- 功率訓練台遊戲：BLE FTMS (0x1826) / Cycling Power (0x1818)，Web Bluetooth；無裝置時模擬功率滑桿/鍵盤
- %FTP 錨定相對位移：55%FTP 與人群同速、80%+ 超越、40%- 被拉開；人群速度以 %FTP 錨定非絕對速度
- 台灣人群角色互動：白沙屯繞境隊伍（ambient 非敵對護送，文化敬意硬性）、路跑人群、單車集團；角色由畫面上方/前方接近、相對位移、超越/被超越事件、juice 只放大事件瞬間
- 直式構圖設計：騎士在下三分之一，人群從上方道路接近；或側面直式捲動——在 GDD 論證選擇
- AI 美術管線：Banana v3 定裝圖 → 首幀影片生成 → 抽幀 → 去背 → atlas。參考唯讀文件 ~/workspace/cycling-chase-game-v3/docs/ART-BIBLE.md 與 CHARACTER-QUALITY-STANDARD.md（先讀）。原型階段用程式繪製 placeholder 角色（色塊/向量形狀，標明 placeholder），資產介面預留 atlas 載入
- 技術評估 Phaser vs PixiJS，選一並論證（直式、sprite atlas、60fps、Web Bluetooth 共存）

## 交付物（全部寫入專案目錄）
1. docs/GDD.md — 遊戲設計：核心循環、直式構圖論證、角色互動系統、功率錨定公式、事件/juice、進度系統
2. docs/ARCHITECTURE.md — 技術架構：引擎選型論證、模組劃分、BLE FTMS 設計（Control Point 不等 ack、指令序列化、Reset 重新 Request Control）、資產管線介面、測試策略
3. 可執行原型骨架：package.json、index.html、src/（TypeScript 或 JS，選型後決定）、模擬功率可玩：騎士+三組人群相對位移、超越事件、HUD 顯示功率/%FTP/速度
4. README.md — 如何執行（npm install / dev server 或靜態伺服）、操作說明、已知限制
5. 測試：至少核心公式（%FTP 相對位移）單元測試可執行通過

## 驗收標準
- npm install && npm run build（或等效）成功；dev server 可啟動
- 原型開啟即見直式畫面、模擬功率調整時人群相對位移正確方向
- 文件完整且與程式一致

繁體中文文件。用盡你的額度做深做滿，不要偷工。
