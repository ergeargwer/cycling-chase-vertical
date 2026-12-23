# Brief5 3D模式第一輪 Grok
專案 ~/workspace/cycling-chase-vertical（Phaser4直式540x960，120 tests）。新增 three.js 3D模式（不破壞2D，模式切換）：
1) npm install three @types/three
2) src/three/ 模組：直式後追視角（相機騎士後上方）、街道無限延伸（道路/標線/路燈程序化）、兩側街屋GLB載入（public/models/*.glb 6件，已減面300KB，GLTFLoader+MeshoptDecoder，物件池回收重排）、夕陽氛圍（方向光暖色+霧+天空漸層shader或大球體）
3) 功率驅動：接既有power模組（模擬功率+BLE接口），速度=%FTP錨定，場景移動速度連動；HUD顯示功率/速度/區間（DOM overlay）
4) 人群互動：三組人群（繞境/路跑/集團）以3D placeholder群體（膠囊/盒體+顏色標記，標明placeholder）自前方接近，超越/被超事件接既有events，繞境非敵對
5) 騎士placeholder（低多邊形單車+騎士盒體組合，踏頻動畫）
6) 入口：index.html或main.ts加3D模式切換（?mode=3d 或按鈕），2D預設不變
7) 效能：pixelRatio上限、frustum culling、FPS監控顯示
8) 測試：新增three模組單元測試（速度換算/池回收邏輯抽純函數），npm test/build全過
完成摘要輸出。不改v3。
