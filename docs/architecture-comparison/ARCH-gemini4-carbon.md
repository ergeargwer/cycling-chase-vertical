# 《島嶼破風：台灣直式功率騎乘》商業級產品與技術架構規格書

**文件版本**：v1.0.0（Execution-Ready）  
**目標讀者**：指揮官 Agent (Mia)、Coding Agents、Art Pipeline Agents、QA Review Models、人類製作人  
**專案代號**：`PROJECT-FORMOSA-RIDE`

---

## 1. 需求釐清與商業定位

### 1.1 核心體驗一句話
**「在手機與平板直立單手可握的視野裡，用雙腿真實瓦數穿梭充滿生命力的台灣街頭，與白沙屯香燈腳並肩、在夜市霓虹下破風間歇。」**

### 1.2 目標用戶（Target Audience）
1. **核心層（台灣室內訓練台騎士）**：擁有智慧訓練台（Wahoo, Garmin/Tacx, Magene, Cycplus, Elite），厭倦歐美風景或高月費，對台灣街景有強烈文化共鳴的車友。
2. **次要層（全球華人／亞洲文化好奇者／直式輕量訓練族）**：使用 iPad / 手機架在車把上（不想開電腦或大電視），追求「30 秒內連上開騎、45 分鐘高效間歇」的都市騎士。

### 1.3 商業定位與競品差異化
| 維度 | Zwift / MyWhoosh | Rouvy | 本專案 (`PROJECT-FORMOSA-RIDE`) |
| :--- | :--- | :--- | :--- |
| **螢幕方向與操作** | 橫式（需電腦/Apple TV/橫置平板） | 橫式實景影片 | **原生直式 9:16**（完美適配車把手機架與直立 iPad，單手拇指操作 UI） |
| **文化與場景生命感** | 歐美虛構島嶼／中東科幻城 | 全球風景區空景道路 | **高密度台灣庶民街景**（騎樓、鐵窗花、閃爍霓虹、動態人群互動） |
| **互動敘事** | 大型電競集團騎／純競技 | 孤獨騎乘實景 | **文化陪伴式互動**（護送媽祖繞境隊伍、追逐外送機車破風、路跑加油團） |
| **硬體門檻与啟動速度** | 肥大（數十 GB），更新慢 | 需高頻寬串流影片 | **極速啟動（包體 < 350MB，冷啟動至開騎 < 15 秒，支援完全離線騎乘）** |

* **定價模式假設** `[假設-01，待裁決]`：
  * **買斷制本體（USD $14.99 / TWD $490）** 或 **免費體驗首條路線（5km + 3 個基礎課表）+ 完整版內購解鎖（IAP）**。
  * **資料片 DLC（USD $4.99）**：後續擴充路線（如：武嶺爬坡專篇、花東海岸專篇）。
  * *不採訂閱制理由*：單人+Agent 團隊初期無力支撐每月高頻線上賽事營運成本；買斷制在車友圈面對 Zwift 漲價潮極具口碑優勢（對標 Indie 精品遊戲）。

### 1.4 非目標（Explicit Non-Goals — 嚴禁 Agent 擅自擴充）
1. **不做即時多人連線（MMO / WebSocket 同步同場百人）**：v1.0 所有路上其他騎士、集團、繞境隊伍皆為本地端 AI 代理或非同步「幽靈車手（Ghost `.fit` 紀錄回放）」。
2. **不做開放世界自由轉彎**：路線為預定義 Spline 軌道（允許超車與 Drafting 的橫向車道偏移 ±3.5m，無自由岔路探索）。
3. **不做自訂捏臉與複雜紙娃娃系統**：v1.0 提供 4 套高品質預設騎士外觀與 6 款車架塗裝切換。
4. **不做 ANT+ 硬體支援**：全平台統一僅支援標準 **BLE FTMS**（涵蓋 2019 年後 98% 智慧訓練台）與標準 BLE HRM / Cadence Profile。
5. **不做橫式（16:9）響應式雙介面**：鎖定 9:16（相容 iPad 3:4 安全區裁切/擴展），集中所有美術與 UI 算力於直式構圖。

---

## 2. 商業銷售等級門檻定義（Quality Gates）

未達以下量化指標，不得進入發布階段，直接拒絕（Reject）PR：

### 2.1 美術與視覺生命感（解決前版「生硬、灰模、無貼圖、靜態」痛點）
1. **骨骼動畫（Skeletal Animation）**：
   * **禁止無骨骼頂點位移（程式 bobbing）充當角色動作**。
   * 3D 角色（玩家騎士、AI 單車手、外送騎士）必須具備標準骨架（Humanoid / Bike-Rig ≥ 24 bones），踩踏循環須由 **IK（Inverse Kinematics）鎖定踏板曲柄相位** + 上半身呼吸/搖車（Out-of-saddle）動畫混合（Animation Blending），踏頻（RPM）與曲柄角速度誤差 `< 2%`。
   * 行人/繞境人群：中近景（距鏡頭 `< 25m`）為完整骨骼動畫 3D 角色或 **高品質 2.5D Billboard Sprite Atlas**（已驗證管線，幀率 `≥ 24 fps`，單循環 `≥ 16 幀`，去背邊緣 Alpha 殘留雜訊像素 `< 0.5%`，循環首尾幀 SSIM 結構相似度變化平滑無跳幀）。
2. **材質與貼圖（PBR Texturing）**：
   * **零灰模、零純頂點色分帶（Vertex-color banding）**。所有距離鏡頭 `30m` 內物件必須具備 PBR 貼圖（Albedo + Normal + Roughness/Metallic ORM 合併圖，車體與招牌須有 Emissive 自發光貼圖）。
   * 角色貼圖解析度：`1024×1024`（主角 `2048×2048`）；街屋模組貼圖紋素密度（Texel Density）統一為 `256 px/meter ± 20%`。
3. **場景生命感（Scene Liveness Index）**：
   * 任一凍結畫面外，正常騎乘時螢幕內**必須同時存在 ≥ 3 層動態元素**：
     * L1 環境微動態：招牌霓虹閃爍/跑馬燈 Shader、宮廟燈籠隨風微擺（Vertex Wind Shader）、路面濕潤反光或落葉粒子。
     * L2 交通/人群動態：至少 2~15 個具獨立速度向量的移動實體（行人、機車、單車、繞境隊伍）。
     * L3 鏡頭與物理回饋：依瓦數與速度動態變化的 FOV（`55° ~ 72°`）、破風氣流線（Drafting VFX）、壓過減速丘/人孔蓋的微幅鏡頭阻尼震動。
   * **防重複率**：連續騎乘 `1,000m` 內，完全相同組合（建築本體 + 招牌組合 + 鐵窗花配件）的街屋立面不得連續出現，且相鄰出現間距 `≥ 150m`。

### 2.2 效能指標（Performance）
* **基準測試裝置**：iPad (9th Gen, A13) / iPhone 13 / 中階 Android (Snapdragon 778G)。
* **幀率**：穩定 **60 FPS**（1% Low FPS `≥ 50 FPS`）；同屏 `15` 名動態角色 + 夜市發光場景下 Draw Calls `< 150`，總三角面數 `< 250,000 tris`。
* **載入與包體**：App 初次安裝包體 `< 250 MB`（含首條完整路線）；冷啟動至主選單 `< 4 秒`，點擊開騎至場景可踩踏 `< 5 秒`；記憶體峰值（RAM） `< 650 MB`（防止 iOS WebView OOM 閃退）。

### 2.3 穩定性與硬體通訊（Stability & BLE）
* **連續騎乘測試**：`90 分鐘` 高強度間歇課表（ERG 功率頻繁切換 + 場景循環）**零閃退、零記憶體洩漏**（90 分鐘前後 Heap 增長 `< 15 MB`）。
* **BLE 斷線重連**：訓練台訊號中斷後，遊戲自動暫停計時或維持慣性滑行 `5 秒`，背景自動重連（Auto-reconnect）成功率 `> 99%`，重連耗時 `< 3 秒`，**絕不丟失已騎乘的 `.fit` 紀錄數據**（每 5 秒寫入本地端 Write-Ahead Log）。
* **ERG 控制精準度**：課表切換目標瓦數時，`1.5 秒` 內發送 FTMS `Set Target Power (0x05)` 指令，並具備防暴衝平滑過渡（Ramp 2 秒）。

### 2.4 授權合規與文化尊重（Legal & Cultural Compliance）
* **AI 生成資產合規**：Banana v3 / Meshy 必須使用**付費商業授權訂閱層級（Commercial License Tier）**生成，所有生成紀錄（Prompt、Seed、時間戳、帳號憑證）自動寫入 `asset_manifest.json` 備查（應對 Apple / Google / Steam 審核）。
* **第三方資產**：僅限 `CC0`、`MIT`（如 Microsoft Rocketbox 需保留授權聲明於 Credits 頁面）或商用買斷授權音訊；**嚴禁 GPL / CC-BY-NC / 未授權台灣真實連鎖品牌商標**（如 7-11、全家、五十嵐等必須改為諧音原創美術，例：「7-TWENTY」、「全佳」、「五十藍」）。
* **宗教文化敬意準則**：「白沙屯媽祖繞境」事件中，粉紅超跑神轎與香燈腳屬於**文化祝福與護送（Escort & Blessing Buff）機制**——嚴禁碰撞擊飛、嚴禁將神轎設為「擊敗目標」、嚴禁輕佻音效；經過神轎旁自動觸發微幅降速禮讓車道或獲得「順風平安」體力視覺特效。`[待裁決-02：是否使用「白沙屯」實名或「海線媽祖／粉紅神轎繞境」泛稱以規避宮廟商標授權風險，建議採泛稱致敬]`

### 2.5 發布門檻（Release Readiness）
* 通過 **Apple App Store (iOS/iPadOS)** 與 **Google Play Store (Android)** 正式審核規範（隱私權政策、BLE 權限用途說明、健康數據免責聲明、帳號/本地資料一鍵刪除功能、IAP 恢復購買機制）。
* 匯出之 `.fit` 檔案 100% 通過 **Garmin FIT SDK Validator** 驗證，可無報錯手動或自動上傳至 **Strava / Garmin Connect / Intervals.icu**（含正確 Power, Cadence, HR, Speed, Elevation, Virtual GPS 軌跡）。

---

## 3. 技術架構定案

### 3.1 引擎與執行環境選型定案

| 層級 | 選定技術棧 | 定案理由（結合既有教訓） |
| :--- | :--- | :--- |
| **3D 渲染核心** | **Three.js (r165+ WebGL2)** + 自建輕量 ECS (`miniplex`) | 團隊已有原型經驗；前版「生硬」非引擎極限，而是缺骨骼動畫與 PBR 貼圖。搭配 `three-stdlib` 支援 GLTF Skinning、AnimationMixer、InstancedMesh 與 Post-processing (Bloom 對台灣夜市霓虹至關重要)。 |
| **骨骼動畫重定向工具** | **離線 Blender Headless Python Pipeline**（不用執行期 Babylon.js 混搭） | 將 Rocketbox / Mixamo `.fbx` 動作在**建置期（Build-time）**透過腳本統一 Retarget 至標準骨架並烘焙為壓縮 `.glb`（Meshopt / KTX2），徹底避免執行期跨引擎相容問題與 CPU 開銷。 |
| **UI 與 HUD 圖層** | **SolidJS (或 Preact) + TailwindCSS** (DOM Overlay) | 直式 9:16 的訓練儀表板（功率區間條、間歇課表圖表、BLE 配對清單）用 HTML/SVG 渲染比在 WebGL 內畫 UI 清晰銳利 10 倍，且開發極快、不佔 3D Draw Call。 |
| **跨平台包裝與 iPad BLE 解法** | **Capacitor 6 (iOS / Android 原生殼)** + `@capacitor-community/bluetooth-le` | **【定案解決 iPad WebKit 無 Web Bluetooth 問題】**。Capacitor 將 Web 遊戲打包為原生 iOS/Android App，透過原生 CoreBluetooth (iOS/iPadOS) 與 Android BLE API 橋接至 TypeScript。桌面開發期仍可自動 Fallback 至 Chrome `navigator.bluetooth`，達成「一套程式碼，桌面秒速熱重載 + iPad 實機原生連線」。 |
| **本地資料庫** | **Capacitor SQLite** (桌面 Fallback 至 `IndexedDB`) | 儲存結構化訓練課表、騎乘歷史、功率曲線（MMP Curve）與防崩潰 WAL 緩衝。 |

### 3.2 系統模組劃分（Modular Architecture）

```text
src/
├── core/                  # 遊戲主迴圈 (Fixed Timestep 60Hz 物理 + Variable Render)
├── hal-ble/               # 硬體抽象層：Capacitor BLE / WebBLE 雙介面轉接器、FTMS 協定編解碼、Mock 模擬訓練台
├── training-engine/       # 運動科學核心：ERG/Sim 控制迴圈、3s/10s 平滑功率、NP/IF/TSS 即時計算、課表狀態機、FIT 編碼器
├── world-director/        # 路線 Spline 系統、街景 Procedural 拼裝器、LOD 與 Frustum 剔除管理
├── actor-system/          # 騎士 IK 踩踏控制器、AI 交通流 (單車集團/外送機車/路跑/繞境隊伍)、Drafting 空氣動力學計算
├── vfx-audio/             # 夜市霓虹 Bloom、破風流線、程序化環境音訊 (WebAudio：棘輪聲隨滑行觸發、鏈條聲隨瓦數變化、廟會鑼鼓空間音效)
└── ui-hud/                # 9:16 直式單手操控 HUD、區間色彩儀表、課表圖表、Strava 匯出與設定
```

### 3.3 核心資料流（Data Flow — 60Hz / 1Hz 雙頻解耦）

```mermaid
graph TD
    subgraph Hardware ["硬體層 (2Hz ~ 4Hz BLE Notification)"]
        FTMS["智慧訓練台 (FTMS 0x1826)"]
        HRM["心率帶 (HRS 0x180D)"]
    end

    subgraph HAL ["硬體抽象層 (hal-ble)"]
        Adapter["BLE Adapter (Capacitor Native / WebBLE / SimMock)"]
        Parser["FTMS Binary Parser & Command Queue"]
    end

    subgraph SimCore ["運動物理與訓練核心 (10Hz Logic Tick)"]
        Physics["縱向單車物理引擎 (瓦數/坡度/風阻/Drafting -> 速度 m/s)"]
        Workout["課表控制器 (ERG 目標瓦數 / Sim 坡度阻力指令)"]
        Metrics["生理指標計算器 (NP, IF, TSS, MMP, 5s WAL 寫入)"]
    end

    subgraph Render60 ["視覺與音訊呈現層 (60Hz Render Loop)"]
        Spline["道路 Spline 推進 & 街景 Chunk 動態載入"]
        ActorIK["角色骨骼 AnimationMixer + 曲柄 RPM IK + 超車橫移"]
        HUD["9:16 直式 HUD (10Hz 節流更新避免 DOM 重排)"]
    end

    FTMS -->|Indoor Bike Data 0x2AD2| Adapter --> Parser
    HRM -->|Heart Rate 0x2A37| Adapter
    Parser -->|Raw Watts, RPM, BPM| Physics
    Parser --> Metrics
    Physics -->|Virtual Speed, Draft %| Spline
    Physics -->|Speed, RPM| ActorIK
    Workout -->|0x05 Target Power / 0x11 Sim Grade| Parser -->|Write Control Point 0x2AD9| FTMS
    Metrics --> HUD
    Physics --> HUD
```

### 3.4 BLE / iPad 平台定案策略
1. **統一介面 `IBleTransport`**：定義 `scan()`, `connect()`, `subscribeCharacteristic()`, `writeCharacteristic()`。
2. **執行期自動偵測**：
   * 若 `Capacitor.isNativePlatform() === true`（iPadOS / iOS / Android）：載入 `CapacitorBleTransport`（呼叫原生 CoreBluetooth，100% 支援 iPad 連接所有 FTMS 訓練台，背景螢幕常亮由 `@capacitor-community/keep-awake` 鎖定）。
   * 若為 Desktop Chrome 開發環境：載入 `WebBluetoothTransport`。
   * 若為自動化測試環境（CI / Agent Headless 驗收）：載入 `VirtualTrainerTransport`（可注入正弦波瓦數、衝刺 800W、斷線重連事件）。
3. **FTMS 控制權握手規範**：連線後必先寫入 `0x00 (Request Control)` 至 `0x2AD9` 並等待 Indication `0x80-0x00-0x01` 成功後，再啟動 `0x07 (Start/Resume)`，解決部分國產訓練台（如 Magene / Cycplus）無握手直接發 ERG 瓦數無反應的通病。

### 3.5 存檔、雲端與完全離線設計（Offline-First）
* **100% 離線可玩**：所有 3D 資產、課表庫、物理運算、`.fit` 生成皆在本地完成，地下室車庫無 Wi-Fi 亦可完整訓練。
* **外部生態系同步（不自建昂貴後端伺服器）**：
  * v1.0 採用 **OAuth2 PKCE 純客戶端直連 Strava API**（或透過單一極輕量 Cloudflare Worker 代管 Token Refresh，月成本 $0），騎完一鍵上傳 Strava；並支援原生 `Share Sheet` 直接匯出 `.fit` 檔至 Garmin Connect / Apple Files。
  * App 存檔備份直接掛載 **iCloud Drive / Google Drive AppData** 同步 SQLite 備份檔。

---

## 4. 美術管線架構（Art Pipeline & Quality Gates）

為徹底根除前版「靜態灰模、程式 bobbing」問題，建立**半自動化、量化把關的混合美術管線（Hybrid 3D + 2.5D Sprite Atlas Pipeline）**。

### 4.1 角色比例基準（Canonical Scale Standard）
* 世界單位：`1 unit = 1.0 meter`。
* **基準高度 `1.0H = 1.42m`**（標準公路車騎士在騎乘握把姿勢下的地面至頭頂高度；站立成人身高為 `1.20H = 1.70m`，車輪直徑 `700c = 0.68m`）。所有資產入庫前由腳本強制檢查 AABB Bounding Box，偏差 `> ±3%` 直接退回。

### 4.2 角色分類與雙軌製作管線

#### 軌道 A：全 3D 骨骼動畫管線（用於：玩家騎士、AI 單車集團、外送機車騎士）
1. **定裝圖生成（Banana v3）**：輸出正視、側視、背視 T-pose（單車服、台灣外送箱機車服），確保無陰影干擾與台灣文化細節正確。
2. **模型與貼圖生成（Meshy Image-to-3D + Retexture）**：
   * 生成 High-poly 後自動 Remesh 控制於 **角色 `4,500 ~ 7,000 tris`、公路車 `5,000 tris`**。
   * 匯出 PBR 貼圖（Albedo, Normal, Roughness, Metallic）。
3. **標準化綁骨與動作烘焙（Blender Headless Python Agent 腳本）**：
   * *禁止直接使用未修正的自動綁骨直接進遊戲*。
   * 匯入 **Microsoft Rocketbox (MIT)** 或預驗證標準單車骨架，將踩踏基礎循環（Seated Pedaling 60/90/120 RPM、Standing Climb 抽車、Coasting 滑行、左/右微傾超車）Retarget 至角色模型。
   * 車輪、曲柄（Crank）、踏板（Pedal）分離為獨立子節點，由遊戲引擎依即時車速與踏頻精確驅動旋轉，雙腳腳掌 Bone 由 Two-Bone Analytic IK 吸附踏板軸心。
4. **壓縮封裝（`gltf-transform` CLI）**：貼圖轉 `KTX2 (BasisU ETC1S/UASTC)`，網格 `Meshopt` 壓縮，輸出單一 `.glb`（單角色檔案 `< 2.5 MB`）。

#### 軌道 B：高品質 2.5D 影片抽幀 Sprite Atlas 管線（用於：白沙屯繞境隊伍、香燈腳、路跑人群、騎樓行人）
* **採用理由**：繞境與路跑動輒同屏 20~40 人，且你已驗證「影片抽幀 2D 正側面品質通過」。在直式後追固定視角下，具法線貼圖受光（Normal-mapped）與地面接觸陰影（Contact Shadow Blob）的 2.5D 序列幀角色，生命感與衣擺飄動自然度**遠勝低面數生硬 3D 小人**，且 GPU 開銷僅 1/10！
* **管線步驟**：
  1. Banana v3 產出文化正確定裝圖（如：戴橘帽背「勇」字旗香燈腳、扛粉紅超跑轎班、台灣馬拉松跑者） → 圖生影片（Kling / Runway / Veo 固定機位綠幕或純色背景循環步態，視角：後斜視 15° 與正背視兩組角度，完美契合後追超越視角）。
  2. **自動化處理腳本（Python OpenCV + rembg/BiRefNet）**：
     * 抽幀（24 fps，擷取 1~2 個完整步態週期 24~32 幀）。
     * 尋找首尾結構最接近幀（Optical Flow + SSIM `> 0.94`）做 Cross-blend 無縫循環接縫。
     * 高精度去背 + 邊緣腐蝕 1px 去綠邊/白邊（檢查半透明邊緣雜訊 `< 0.5%`）。
     * 腳底最低非透明像素自動對齊 Pivot `(0.5, 0.0)`，統一縮放對齊 `1.20H` 比例。
     * 透過 Sobel/AI 法線估算生成對應 **Normal Map Atlas**（讓夜市霓虹燈光能真實照亮 2.5D 人群邊緣！），打包為 `2048×2048 KTX2` 圖集。

### 4.3 台灣街道場景分工管線（Procedural Assembly + Hero Assets）

| 資產類別 | 製作來源分工 | 規格與生命感技術 |
| :--- | :--- | :--- |
| **道路基底、人行道、分隔島** | **程序化生成（Spline Extrusion）** + CC0 PBR 柏油/紅磚貼圖 | 沿路線曲線動態擠出（含坡度起伏），疊加標線（雙黃線、待轉區白框、斑馬線 Decal）與微濕反光 Roughness Map。 |
| **台灣騎樓街屋模組（12 款基底）** | **Blender 模組化建模（Coding Agent 寫 Geometry Nodes / Python 腳本）** + CC0 磁磚/洗石子/鐵皮貼圖 | 拆分為「1F 騎樓柱廊 + 2~4F 立面 + 頂樓鐵皮加蓋」三層自由混搭，天然產生 `12×12×6 = 864` 種不重複組合。 |
| **靈魂配件庫（招牌、鐵窗花、冷氣機、電線桿、三角錐）** | **Banana v3 生圖 → 向量化/深度圖擠出 3D** 或 **Meshy 單件精修**（共 45 件） | 橫招/直招掛載獨立 **Emissive 霓虹閃爍 Shader**（可動態換字貼圖）；鐵窗花使用 Alpha-cutout 雙面貼圖省面數。 |
| **地標級 Hero Assets（宮廟牌樓、夜市入口拱門、粉紅超跑神轎）** | **Banana v3 多視角定裝 → Meshy 高精度生成 + Blender 人工/Agent 修整 UV 與自發光** | 最高視覺焦點，面數預算 `15,000 ~ 25,000 tris`，配專屬點光源與燈籠串擺動 Vertex Shader。 |
| **天空盒與遠景山脈/高樓** | **高品質 HDRI (CC0 + 台灣黃昏/夜景調色)** + 遠景剪影層 | 提供真實 PBR 環境反射（讓單車烤漆與安全帽反光具商業質感）。 |

### 4.4 自動化美術品質閘門（Automated Art QA Gate — `tools/validate-asset.py`）
任何資產合入 `assets/` 目錄前，CI 腳本強制執行以下檢查，任一失敗即阻斷：
1. **尺寸檢查**：Bounding Box 高度是否符合該類別定義區間（如騎士 `1.42m ± 0.04m`）。
2. **灰模與貼圖檢查**：檢查所有 Material 是否皆綁定 `baseColorTexture` 且貼圖色度標準差（Saturation StdDev）`> 0.08`（攔截無貼圖灰模與純色塊）。
3. **骨骼動畫檢查**：3D 角色 `.glb` 必須包含 `skins.length > 0` 且 `animations.length >= 3`，所有頂點 `JOINTS_0` 權重總和誤差 `< 0.001`。
4. **Sprite 接縫與去背檢查**：計算邊界 2px 外 Alpha `> 0` 的孤立噪點率 `< 0.5%`；計算最後一幀與第一幀的流暢度差分無突變峰值。
5. **效能預算檢查**：單一 `.glb` 面數與貼圖尺寸不超標，且已轉為 KTX2 格式。

---

## 5. Phase 分階段 Roadmap（MVP 與 商業版 v1.0 分離）

### 階段總覽
* **MVP 定義（Phase 0 ~ Phase 2 完成）**：iPad 實機可透過 BLE 連接真實訓練台，在 **1 條具完整生命感的 3km 台灣街頭環狀路線** 上進行自由騎乘與 3 組 ERG 間歇課表，具備骨骼動畫主角、AI 單車手 Drafting 與匯出標準 `.fit` 檔。
* **商業銷售版 v1.0 定義（Phase 3 ~ Phase 5 完成）**：**15km 完整台灣山海街景路線**（含騎樓市街、廟口夜市、濱海省道三段地貌）、完整文化互動事件（媽祖繞境護送、路跑加油、外送員追逐）、25+ 結構化課表與 4 週訓練計畫、完整音效、通過雙平台商店審核上架販售。

---

### Phase 0：基礎工程與 iPad BLE 硬體打通（工期預估：1.5 週）
* **目標**：消滅最高技術風險（iPad BLE 連線與 FTMS ERG/Sim 雙向控制），建立 Capacitor + Three.js + 60FPS 空白迴圈基座。
* **工作內容**：
  1. 初始化 Vite + TypeScript + Three.js + SolidJS + Capacitor 6 (iOS/Android) 專案骨架。
  2. 實作 `hal-ble`（支援 FTMS `0x1826` 功率/踏頻讀取、`0x2AD9` Request Control / ERG Target Power / Sim Grade 寫入，以及 HRM `0x180D` 心率讀取）與 `VirtualTrainerTransport` 模擬器。
  3. 實作螢幕常亮、本地 SQLite WAL 防丟失紀錄器、Garmin `.fit` 二進位編碼匯出器。
* **交付物**：可安裝於測試 iPad 的 TestFlight / Xcode 直裝 App（極簡除錯儀表板 + 3D 格線地面）。
* **量化驗收標準**：
  * iPad 實機在 `10 秒` 內掃描並連上實體訓練台，即時顯示瓦數/踏頻延遲 `< 300ms`。
  * 點擊切換 `150W -> 250W -> 100W` ERG 按鈕，訓練台阻力於 `2 秒` 內確實改變且不掉線。
  * 騎乘 `10 分鐘` 匯出 `.fit` 檔，上傳 Strava 測試帳號（設為私人）100% 解析成功無欄位缺失。
* **風險與退路**：部分舊款訓練台不支援標準 FTMS 只支援 Cycling Power Service (`0x1818`) + 私有阻力控制 → 退路：`hal-ble` 預設向下相容 `0x1818` 唯讀功率模式（仍可自由騎乘與依瓦數看課表提示，UI 標示「此設備為手動變速模式」）。

### Phase 1：美術管線驗證與「一百公尺黃金垂直切片 (Golden Slice)」（工期預估：2.5 週）
* **目標**：正面擊破前版「生硬、無貼圖、靜態」痛點。在寫任何複雜遊戲系統前，先做出 **200m 達到商業發售視覺水準的台灣夜市騎樓街景 + 全骨骼 IK 踩踏主角**，通過人類盲評。
* **工作內容**：
  1. 建立 `tools/validate-asset.py` 自動驗收閘門與 Blender Headless Retargeting 腳本。
  2. 產出主角騎士 + 公路車 PBR `.glb`（含 IK 曲柄踩踏、抽車搖擺、呼吸混合、車輪滾動與棘輪音效）。
  3. 產出 4 款台灣騎樓街屋模組 + 15 款發光霓虹招牌/鐵窗花 + 柏油微濕反光路面 + Bloom 後處理。
  4. 產出 2 款 2.5D Sprite Atlas 行人與 1 款 3D 外送機車，置入街道產生相對位移與生命感。
* **交付物**：iPad 實機可踩踏驅動的 200m 無縫循環「黃金切片」版本與 30 秒實機錄影。
* **量化驗收標準**：
  * iPad 實機穩定 **60 FPS**（Draw calls `< 120`）。
  * 踏頻從 `60 RPM` 加速至 `110 RPM`，腳掌與踏板軸心零脫離（IK 誤差 `< 1cm`），過 `350W` 自動平滑過渡至站立抽車骨骼動畫。
  * **人類製作人盲評／驗收**：對比前版原型截圖，確認「生硬感、灰模感、靜態重複感」完全消除（視覺評分 `≥ 8/10`）方可進入 Phase 2。
* **風險與退路**：Meshy 生成的單車硬表面（車架幾何）可能歪曲不直 → 退路：**單車車架與輪組改用 CC0 高品質硬表面 CAD/Blender 標準模型**，僅「塗裝貼圖」與「人物角色」走 AI 生成管線（硬表面用傳統建模省錢且精準 10 倍）。

### Phase 2：MVP 核心騎乘迴圈與結構化訓練系統（工期預估：3 週）
* **目標**：完成可完整日常訓練的 **MVP 版本**。
* **工作內容**：
  1. 擴充為 **3km 台灣市街環狀路線**（Spline 坡度起伏 `-3% ~ +6%`，程序化街屋防重複拼裝器）。
  2. 實作單車空氣動力學物理與 **Drafting（跟車破風省力最高 28%，附氣流視覺線條與「緊跟破風！」HUD 提示）**，加入 6~10 名 AI 單車手與單車小集團。
  3. 實作 `training-engine`：FTP 設定、7 個功率區間色彩直式 HUD、3 組經典結構化課表（2x15 Sweet Spot、30/30 間歇、金字塔課表）、即時與結算 **NP / IF / TSS / 功率曲線 (MMP 5s, 1m, 5m, 20m)**。
  4. 實作本地「幽靈車手（Ghost）」：讀取玩家過去同路線最佳 `.fit` 紀錄化為半透明車手同場競速。
* **交付物**：**MVP 內部封測版**（自己每日在 iPad 上實際訓練使用）。
* **量化驗收標準**：
  * 完成連續 `60 分鐘` 實機騎乘零閃退、零掉幀（1% Low `≥ 50 FPS`）。
  * NP / IF / TSS 計算結果與同份 `.fit` 上傳至 Intervals.icu 算出的數值誤差 `< ±1.5%`。
  * 街屋連續 `1,000m` 無相鄰重複立面。

### Phase 3：台灣文化靈魂事件與 15km 商業內容擴充（工期預估：4 週）
* **目標**：注入全球獨一無二的台灣文化差異化內容，將資產量擴充至商業銷售規模。
* **工作內容**：
  1. 擴充路線至 **15km 台灣縮影環線**：
     * 區段 A（0~5km）：繁華騎樓市街與黃昏夜市段（微平路衝刺）。
     * 區段 B（5~10km）：海線省道與宮廟牌樓段（平緩丘陵 + 側風感）。
     * 區段 C（10~15km）：山道茶園爬坡段（平均坡度 `4%~8%` 抽車路段，遠眺夜景下坡回市街）。
  2. **三大台灣人群互動系統**：
     * **媽祖繞境隊伍（文化敬意護送）**：利用已驗證的 2.5D Sprite Atlas 管線呈現香燈腳大軍與 3D 粉紅超跑神轎、開路鑼鼓車。玩家追上隊伍時自動切換至外側禮讓車道並進入「護送共騎區（500m）」，畫面浮現溫暖祈福燈火粒子與鑼鼓空間音效，完成護送解鎖專屬文化成就徽章。
     * **清晨/夜間路跑人群**：分隔線另一側或專屬路跑道上的跑者群，玩家高瓦數（`> 120% FTP`）刷過時觸發跑者揮手加油音效與動態模糊速度感。
     * **台灣機車外送員破風挑戰（Derny Pacing Event）**：隨機出現外送機車以 `38~45 km/h` 穩定巡航，玩家若能衝刺咬住車尾 Drafting 維持 `60 秒` 不掉隊，獲得大量爆發力經驗與趣味成就。
  3. 擴充課表庫至 **25 組課表**（支援匯入標準 `.zwo` / `.erg` 檔案！）與 **2 套 4 週結構化訓練計畫**（FTP 提升計畫、燃脂耐力計畫）+ **30 項台灣味成就系統**。
* **交付物**：功能完整版（Feature Complete Beta）。
* **量化驗收標準**：
  * 同屏出現繞境隊伍（`25+` Sprite 角色 + 神轎燈光 + 玩家 + 3 名 AI 騎士）時，iPad 基準機 FPS 仍 `≥ 55 FPS`，RAM `< 650 MB`。
  * 匯入任一外部 `.zwo` 課表檔解析成功率 `100%`。
  * 所有 100+ 項美術與音訊資產 100% 通過 `validate-asset.py` 與 `asset_manifest.json` 商業授權檢查。

### Phase 4：音訊打磨、新手引導、商店合規與壓力測試（工期預估：2.5 週）
* **目標**：補足商業產品最後 20% 的精緻度與合規性。
* **工作內容**：
  1. **動態聲音景觀（Soundscape）**：隨車速變化的風切聲、隨滑行觸發的高級公路車花鼓棘輪聲（Freehub Ratchet）、夜市人聲環境音、廟會北管/鑼鼓（CC0/商用授權庫混音）、課表倒數提示音（可獨立開關背景音樂以利玩家自己邊聽 Podcast/Spotify——**注意：iOS Audio Session 必須設為 `Ambient / MixWithOthers`，絕不可打斷玩家的背景音樂！**）。
  2. **30 秒極速開騎引導（Onboarding）**：首次開啟自動引導 BLE 權限、一鍵測算/輸入預估 FTP、無訓練台時提供「體驗觀戰模式」供商店審核員測試（**關鍵：Apple 審核員沒有智慧訓練台！必須內建隱藏或明顯的『無硬體模擬體驗模式』否則必被 App Store 以無法測試功能為由退件！**）。
  3. 整合 RevenueCat 或原生 StoreKit 2 / Google Play Billing 內購解鎖、Strava OAuth 直連、繁中/英文雙語系（面向全球車友銷售）。
* **交付物**：Release Candidate (RC1) 上架候選包。
* **量化驗收標準**：
  * 開啟 Apple Music / Spotify 播放音樂時打開遊戲，外部音樂**零中斷**。
  * 無訓練台連線下，App Store 審核員可在 3 次點擊內進入「模擬功率體驗模式」完整看到 3D 騎乘與課表運作。
  * 連續 5 場各 60 分鐘自動化壓力測試（由 `VirtualTrainerTransport` 驅動）零報錯。

### Phase 5：雙商店審核提交與商業正式發布 v1.0（工期預估：1.5 週）
* **目標**：正式上架 App Store 與 Google Play Store 銷售。
* **交付物**：商店頁面（9:16 實機預覽影片、中英商店文案、隱私權政策網頁）、v1.0.0 正式版上架。

---

## 6. AI Agent 團隊任務拆解與協作協定

### 6.1 角色分工矩陣（Role Allocation）

| 角色代號 | 負責實體 / 模型建議 | 核心職責與權限邊界 |
| :--- | :--- | :--- |
| **人類製作人 (Producer)** | 單人開發者（你） | 商業決策裁決、iPad + 真實訓練台實機踩踏體感驗收、文化品味最終盲評、Apple/Google 開發者帳號操作。 |
| **指揮官 (Mia - Orchestrator)** | 高階推理規劃模型 | 維護 `TASK_BOARD.md`、將 Phase 拆解為原子級工單（單張工單修改檔案 `≤ 5` 個）、分派 Coding / Art Agent、彙整測試報告呈交人類。**禁止自己直接繞過測試合入程式碼**。 |
| **核心程式 Agent (Coder-Core)** | 頂尖 Coding Agent (Claude Code / Codex 級) | 負責 `hal-ble`、`training-engine`、`.fit` 二進位編碼、物理引擎、SQLite 儲存。強制附帶 Vitest 單元測試（覆蓋率 `≥ 90%`）。 |
| **3D 與視覺 Agent (Coder-3D/UI)** | 擅長前端與 WebGL 之 Coding Agent | 負責 Three.js 場景組裝、Spline 擠出、IK 控制器、Shader (霓虹/風擺)、SolidJS 9:16 HUD。 |
| **美術管線 Agent (Art-Pipeline)** | Python / Blender CLI 腳本 Agent | 操作 Banana v3 / Meshy API、執行 Blender Headless 綁骨烘焙、影片抽幀去背打包 Atlas、維護 `asset_manifest.json`。 |
| **獨立審查員 (QA-Reviewer)** | 先進多模態推理模型（與寫碼者不同實例，防自我感覺良好） | 審查程式碼架構與記憶體洩漏、**檢視 Headless Chrome 自動截圖／錄影影格進行視覺多模態盲評**（抓穿模、破圖、灰模、UI 遮擋）。 |

### 6.2 標準交接工單格式（Handoff Packet Schema）
Mia 派發任何任務給 Sub-agent 時，必須使用以下結構化 Markdown/YAML 格式：
```yaml
task_id: "P1-ART-003"
title: "主角騎士骨骼 IK 踩踏控制器與 RPM 同步"
owner_agent: "Coder-3D"
context_files:
  - "src/actor-system/CyclistController.ts"
  - "assets/characters/player_cyclist.glb"
constraints:
  - "嚴禁使用無骨骼 position.y 正弦波上下晃動 (bobbing)"
  - "每幀零 GC 物件分配 (預先配置 THREE.Vector3 / Quaternion 暫存池)"
deliverables:
  - "實作 Two-Bone IK 鎖定左右踏板 dummy node"
  - "輸出 Headless 60RPM 與 110RPM 連續 120 幀截圖序列供 QA-Reviewer 檢查"
acceptance_cmd: "npm run test:ik && python tools/validate-visual-frames.py --dir ./artifacts/P1-ART-003"
```

### 6.3 三級驗收與缺陷分級流程（Verification & Triage）
1. **自動化門檻（Automated CI）**：TypeScript `strict: true` 零錯誤 → Vitest 單元測試全過 → `validate-asset.py` 全過 → Playwright Headless WebGL 渲染測試（確認 FPS 與無 WebGL Warning）。
2. **多模態模型盲評（AI Visual Blind Review）**：`QA-Reviewer` 讀取自動錄製的 9:16 遊戲畫面組圖（不看程式碼，只看畫面），依商業評分表針對「材質光影、人物比例、姿勢自然度、直式 UI 易讀性」逐項打分，低於 8 分直接開立缺陷單退回 Mia。
3. **缺陷分級（Bug Severity）**：
   * **P0（阻斷級，立即停線修復）**：BLE 斷線無法重連、ERG 瓦數失控暴衝、`.fit` 檔案損毀遺失、閃退/OOM、未授權資產混入、App Store 必退件項目。
   * **P1（商業品質缺陷，不得跨 Phase 留存）**：角色滑步/IK 脫踏、灰模缺貼圖、FPS 低於 50、9:16 瀏海/動態島遮擋 UI、街屋明顯重複穿模。
   * **P2（體驗優化，排入打磨 Backlog）**：次要招牌配色微調、非核心音效細節、成就圖示美化。
4. **實機黃金驗證（Human-in-the-loop）**：每週五固定打包一次 iPad TestFlight / 開發包，由人類製作人**實際上訓練台流汗踩踏 30 分鐘**——這是任何 AI 模型無法取代的體感驗收（檢驗疲勞高心率時直式 HUD 字體夠不夠大、按鈕單手大拇指好不好按、破風視覺爽度夠不夠）。

---

## 7. 成本估算與控制點（Budget & Cost Control）

以「單人 + AI Agent 團隊，開發週期約 **15 週（3.5 ~ 4 個月）** 達商業版 v1.0」估算：

| 成本項目 | 量級估算 (USD) | 明細與計算基礎 | 關鍵成本控制點（防爆表機制） |
| :--- | :--- | :--- | :--- |
| **3D / 貼圖生成 Credits (Meshy Pro/Max)** | **$120 ~ $240** | 商業授權訂閱約 $30~$60/月 × 4 個月（約需定案 15 個精修 3D 物件/角色，含 4x 試錯淘汰率共約 60 次生成）。 | **【鐵律】單車車架、輪組、騎樓水泥柱廊一律用 Blender 腳本/CC0 硬表面建模（$0）**；Meshy Credits 只花在有機角色與宮廟神轎等複雜雕花物件！ |
| **2D 定裝與影片抽幀 (Banana v3 + 圖生影片 API)** | **$100 ~ $220** | 定裝圖與招牌紋理約 300 張；2.5D Sprite 循環步態短片（繞境/路跑/行人共約 15 組角色 × 3 次試錯 = 45 段 5 秒影片）。 | 先用靜態定裝圖通過人類/QA 審核文化細節後，**才允許呼叫昂貴的影片生成 API**；嚴禁 Agent 寫無上限 Retry 迴圈刷影片 API。 |
| **AI Coding & Review Agents (API / 訂閱)** | **$300 ~ $600** | 主力訂閱（Claude Max / ChatGPT Pro 等既有月費）+ 自動化 CI 多模態視覺審查 API Token 消耗。 | 每次派工精準餵入 `context_files`（控制在 `< 30k tokens`），禁止讓 Agent 每次全庫掃描或讀入 `.glb` / Base64 圖檔進 Context。 |
| **音訊與字體授權** | **$0 ~ $60** | 優先採用 CC0（Freesound CC0 / Kenney / OpenGameArt）+ 開源商用字體（源石黑體 / Noto Sans TC / 台灣道路體風格開源字型）；必要時買 1 套商用環境音效包。 | 入庫前強制登記授權網址至 `asset_manifest.json`。 |
| **發布與基礎設施成本** | **$125 / 首年** | Apple Developer Program ($99/年) + Google Play Console ($25 一次性) + 網域/隱私權靜態頁 (Cloudflare Pages $0)。 | 採 Offline-First + 客戶端直連 Strava，**後端伺服器月費 = $0**，無營運失血壓力。 |
| **總計現金支出** | **約 $645 ~ $1,245 USD** | 約合台幣 **NT$ 21,000 ~ 40,000 元** 即可完成商業級上架產品。 | 每日 API 花費硬上限（Hard Cap）設為 `$15/day`。 |

---

## 8. 風險清單與緩解策略（Risk Register）

| 類別 | 高風險情境 | 發生機率 / 衝擊 | 具體緩解與退路設計 |
| :--- | :--- | :--- | :--- |
| **技術** | iOS WebView (WKWebView) 在載入大量 KTX2 貼圖與 3D 模型後觸發硬性記憶體上限閃退（Jetsam Kill）。 | 中 / 極高 | 1. 強制所有貼圖使用 GPU 原生壓縮格式 `KTX2`（VRAM 佔用減 75%）。<br>2. 街景採 3-Chunk 滑動視窗（只保留後方 100m、前方 350m），離開視窗強制執行 `geometry.dispose()` 與 `texture.dispose()`，CI 自動監控 `renderer.info.memory` 不得單調遞增。 |
| **技術** | 不同廠牌訓練台（Wahoo, Tacx, Magene, Elite）對 FTMS `0x2AD9` 指令實作有微小韌體差異導致 ERG 卡死。 | 高 / 高 | 建立「訓練台相容性設定檔（Quirks Config）」：內建指令發送佇列（間隔 `≥ 250ms` 不併發寫入）、支援切換 `FTMS Standard` 與 `Legacy Cycling Power` 模式，並提供一鍵匯出 BLE 通訊 Log 供快速修補。 |
| **美術品質** | 3D 角色與 2.5D Sprite Atlas 人群同場時，光影色調割裂，看起來像「貼紙貼在 3D 路面上」。 | 中 / 高 | 1. 2.5D Sprite 必須啟用自動生成的 **Normal Map 參與場景同套點光源/霓虹燈著色**。<br>2. 腳底強制繪製接地橢圓軟陰影（AO Contact Shadow）並同步場景距離霧（Exponential Height Fog）。 |
| **授權合規** | Apple / Google 質疑 AI 生成內容版權，或台灣真實店家招牌／宮廟名稱引發商標爭議。 | 中 / 高 | 1. 保留所有付費商業層級生成 Log。<br>2. **100% 諧音原創化台灣街頭招牌**（在遊戲圈反而更有幽默話題性！），絕不出現真實註冊商標與真實車牌號碼。 |
| **平台審核** | App Store 審核員因手邊無 BLE 智慧訓練台，停留於連線畫面無法進入遊戲而以 Guideline 2.1 (App Completeness) 退件。 | **極高（必發）** / 高 | 首頁配對畫面下方明確提供 **「無訓練台？以模擬功率體驗（Demo Ride Mode）」** 按鈕，並在 App Store Review Notes 中附上操作說明與實機踩踏操作影片連結。 |
| **商業** | 買斷制初期知名度不足，車友擔心自己的訓練台連不上而不敢先付費購買。 | 高 / 中 | **【推薦採用「免費下載 + 內購完整版解鎖」模式】**：免費版開放「完整 BLE 訓練台配對測試 + 首段 3km 夜市體驗路線 + 2 組基礎課表」，確認自己的訓練台 100% 順暢好玩後，單次內購解鎖完整 15km 路線、繞境事件與全課表庫，轉換率與商店評分將大幅優於純付費下載牆。 |

---

## 9. Definition of Done（完成定義）

### 9.1 階段級 DoD（每個 Phase 結束必檢核）
- [ ] 所有新增程式碼通過 `tsc --noEmit` 嚴格型別檢查與 Linter，無 `any` 逃逸（硬體 Binary DataView 除外且有封裝測試）。
- [ ] 核心邏輯單元測試全數通過，`training-engine` 與 `.fit` 編碼模組測試覆蓋率 `≥ 90%`。
- [ ] 所有新增美術與音訊資產 100% 通過 `tools/validate-asset.py` 量化門檻，並完整登錄授權來源於 `asset_manifest.json`。
- [ ] `QA-Reviewer` 完成多模態截圖盲評，無任何未解決之 `P0` 或 `P1` 缺陷。
- [ ] **已在實體 iPad 上透過真實 BLE 訓練台完成至少 1 次完整騎乘實測**，FPS、記憶體與 `.fit` 匯出達標。

### 9.2 專案級商業發售 DoD（v1.0.0 Ship Gate）
- [ ] **視覺與體驗**：完全達成第 2.1 節標準——全骨骼 IK 踩踏動畫、PBR+霓虹貼圖、三層動態台灣街景生命感、媽祖繞境／路跑／外送員三大文化互動流暢自然。
- [ ] **硬體與訓練專業度**：iPadOS / iOS / Android 實機 BLE FTMS (ERG & Simulation 模式) + 心率帶連線穩定，連續騎乘 90 分鐘零閃退，支援背景音樂共存、螢幕常亮、`.zwo` 匯入與 Strava 一鍵同步。
- [ ] **效能與包體**：基準裝置穩定 60 FPS（最複雜夜市繞境同屏場景 `≥ 55 FPS`），安裝包 `< 250 MB`，完全離線可騎乘。
- [ ] **法務與商店上架**：無任何侵權商標／未授權素材，內建無硬體審核體驗模式、隱私權政策、健康運動安全免責聲明、IAP 購買與恢復購買測試通過，正式取得 **App Store 與 Google Play Store 雙平台上架核准**。

---

## 附錄：待人類製作人開工前裁決事項清單（Action Items for Producer）
Mia 在啟動 Phase 0 派工前，請製作人批示以下 3 點即可立即開工：
1. **`[裁決-01 定價架構]`**：確認採用 **「免費下載（含連線測試 + 3km 試騎）+ 單次內購 USD $14.99 / TWD $490 解鎖完整版」**（架構師強烈推薦，完美解決硬體相容性信任門檻），或是「純付費下載 App」？
2. **`[裁決-02 繞境命名策略]`**：遊戲內文本採用 **「海線媽祖繞境・粉紅神轎」**（泛稱致敬，零商標授權摩擦，視覺與文化感動 100% 保留），或計畫正式發函向白沙屯拱天宮申請官方聯名授權？
3. **`[裁決-03 實機測試設備確認]`**：請提供你手邊主要測試的 **iPad 確切型號（如 iPad Air M1 / iPad 9th Gen）** 與 **智慧訓練台廠牌型號**，以便 `Coder-Core` 在 Phase 0 針對該款訓練台的 FTMS Service UUID 與廣播封包特徵建立第一組黃金測試 Profile。