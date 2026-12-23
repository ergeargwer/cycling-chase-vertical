# 派工 Brief 2 — 系統深化（Grok Build）
在 ~/workspace/cycling-chase-vertical/ 深化現有原型（先讀 docs/GDD.md、ARCHITECTURE.md 與 src/ 現況，測試現 42/42）。不修改 v3。繁體中文文件。用盡額度做深做滿。

## 深化項目（全部實作+測試）
1. 功率反應曲線：平滑/響應延遲模型、衝刺偵測、功率區間（Z1-Z7 %FTP）判定與 HUD 顯示
2. 間歇訓練模式：預設課表（甜蜜點、VO2max 30/30、門檻 2x20 等至少4組）、目標功率帶、達成率、課表進度 UI、ERG/自由模式切換介面（BLE 指令預留）
3. 事件系統深化：超越/被超/集團吸入（drafting 功率節省模型）/掉隊/追趕，事件佇列與冷卻，繞境 ambient 非敵對維持文化敬意
4. Juice 回饋：速度線、超越閃光、連續超越 combo、里程碑、畫面震動分級（可關閉）
5. 訓練數據：NP（30秒滾動四次方）、IF、TSS、區間時間分佈、平均/最大功率、卡路里估算、結算報告畫面
6. 存檔與設定：localStorage 存 FTP/體重/偏好/歷史紀錄（最近10次）、設定畫面
7. 音效設計文件 docs/AUDIO-DESIGN.md：事件音效清單、BGM 強度分層（踏頻對應 BPM）、Web Audio 合成 placeholder 實作（可靜音）
8. 更新 GDD/ARCHITECTURE/README 與新系統一致

## 驗收
- npm test 全通過（新增系統都要有單元測試，總數應顯著增加）
- npm run build 成功
- 完成後輸出摘要：新增模組、測試數、已知限制
