# 雙模型架構文件對照（2026-12-24）

同需求同輸入（PROMPT.md），全新專案、商業銷售等級。

- [ARCH-gemini4-carbon.md](ARCH-gemini4-carbon.md)：Gemini 4 Carbon，384 行／41KB，一次完整輸出。費用估算 US$0.26（輸入 1,014＋輸出 12,655 tokens，$4/$20 每百萬，走 Google 抵免額）。
- [ARCH-gpt63-astra.md](ARCH-gpt63-astra.md)：GPT-6.3 Astra，2,665 行／82KB，輸出上限截斷兩次後續寫拼齊。費用 US$1.12（0.492＋0.481＋0.142，OpenRouter 實扣）。

## 共識（兩份一致）
- 引擎 three.js + TypeScript + Capacitor 原生殼解 iPad BLE（CoreBluetooth），桌面 fallback Web Bluetooth
- 不採訂閱制：免費體驗＋買斷解鎖＋付費擴充 DLC
- 生硬解法：骨骼動畫＋PBR 貼圖＋場景生命感，量化品質閘門
- 素材授權 manifest、AI 生成紀錄備查
- Phase 分段、MVP 與 v1.0 分離、agent 任務與驗收

## 差異
| 面向 | Carbon | Astra |
|---|---|---|
| 產品名 | 《島嶼破風》 | 《島騎 Island Ride》 |
| 工期 | Phase 0–5 共約 15 週 | Phase 0–6 共約 32 週（9–15 個月） |
| 定價 | USD $14.99／TWD $490 買斷，DLC $4.99 | 免費體驗＋買斷＋擴充，訂閱 NT$99–199/月未來選配 |
| 現金成本 | 約 US$645–1,245 | 基準團隊人力成本為主（量級較高） |
| 風格 | 緊湊、表格化、裁決事項 3 點 | 詳盡、系統規格級（物理/DSL/狀態機/相容矩陣） |
| 骨骼管線 | Blender headless 離線 retarget 烘焙 GLB | 資產流程＋mesh/texture 預算規範 |

## 待用戶裁決（合併）
1. 定價架構：免費試騎＋買斷解鎖 vs 純付費下載
2. 繞境命名：泛稱致敬 vs 向拱天宮申請聯名
3. 實機設備：iPad 型號與訓練台型號確認
4. 工期預期：15 週衝刺版 vs 32 週穩健版（影響內容量）
