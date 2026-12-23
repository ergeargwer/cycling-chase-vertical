# 音效設計 — AUDIO-DESIGN

版本：v0.3（2026-12-23）  
實作：`src/audio/audioCues.ts`、`src/audio/AudioEngine.ts`  
狀態：Web Audio **合成 placeholder**，可靜音。正式取樣音效尚未製作。

---

## 1. 原則

- 平常只有低音量節拍 BGM，對應踏頻；事件瞬間才疊加短音。
- 白沙屯繞境維持文化敬意：超越用較柔的正弦波「輕聲超越」，不用戰鬥打擊或嘲諷音。
- 可在設定或按 `M` 靜音；靜音時 BGM 與事件音全部停止，遊戲邏輯不變。
- 瀏覽器需使用者手勢後才能 `AudioContext.resume()`。開局第一次點擊／按鍵會 unlock。

---

## 2. 事件音效清單

| Cue ID | 觸發 | 合成 | 頻率 | 長度 | 備註 |
|---|---|---|---|---|---|
| `overtake` | 超越路跑／集團 | triangle | 660 Hz | 0.16 s | 清楚、短 |
| `overtake-soft` | 輕聲超越繞境 | sine | 392 Hz | 0.22 s | 音量較低 |
| `overtaken` | 被超越 | sine | 330 Hz | 0.18 s | 下行感 |
| `dropped` | 掉隊／拉開 | sine | 220 Hz | 0.24 s | 不驚嚇 |
| `escort` | 同行／咬住 | sine | 523 Hz | 0.28 s | 暖色 |
| `draft` | 集團吸入 | triangle | 587 Hz | 0.20 s | 僅單車集團 |
| `catchup` | 追趕 | square | 494 Hz | 0.16 s | 低增益 |
| `sprint` | 衝刺偵測上升沿 | sawtooth | 784 Hz | 0.12 s | 每段衝刺只播一次 |
| `combo` | 連續超越 ×2 以上（不含繞境） | triangle | 880 Hz | 0.14 s | 疊在超越音之後 |
| `milestone` | 1 / 2.5 / 5 / 10 / 20 km | triangle | 698 Hz | 0.30 s | |
| `workout-segment` | 課表換段 | sine | 440 Hz | 0.18 s | |
| `ui` | 預留介面點擊 | sine | 360 Hz | 0.08 s | 目前未強制綁定 |

正式階段可把上表換成取樣檔，cue ID 保持不變。

---

## 3. BGM 強度分層（踏頻 → BPM）

節拍用短正弦脈衝合成，不是完整編曲。層級只跟踏頻走，不跟絕對瓦數走。

| 層 | 踏頻 | BPM | 脈衝音高 | 用意 |
|---|---|---|---|---|
| idle 輕踏 | 0–69 | 80 | 146 Hz | 恢復、幾乎停踩 |
| cruise 巡航 | 70–84 | 100 | 146 Hz | 對應 Z2 附近巡航 |
| tempo 節奏 | 85–95 | 120 | 146 Hz | 節奏／甜蜜點 |
| drive 推進 | ≥96 | 140 | 196 Hz | 高踏頻、衝刺前後 |

切層時重啟 interval，避免兩套 BPM 重疊。靜音或尚未 unlock 時不啟動計時器。

---

## 4. 與遊戲事件的對應

```
PassDetector → EventQueue（冷卻）→ presentNext
    → JuiceDirector 橫幅／閃光
    → AudioEngine.playCue(cueForEvent)
```

冷卻丟掉的事件不重播音效，避免洗版。進度計數仍以佇列**接受**的事件為準。

---

## 5. 已知限制

- 無正式音樂與環境音（風聲、廟埕人聲、集團飛輪）。
- 合成器在無 `AudioContext` 的測試環境為 no-op。
- iOS Safari 對 Web Audio 與自動播放限制較嚴，需實機確認 unlock。
- BGM 目前是節拍 placeholder，不是依路段換曲。
