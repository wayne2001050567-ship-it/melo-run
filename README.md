# Melo Run｜迷錄樂理跑酷

Melo Music Studio 迷錄音樂工作室的手機優先 3D 樂理無盡跑酷。第一版採 Vite、JavaScript 與 Three.js，無後端；所有模型為原創幾何圖形。沒有商店、登入或線上排行榜。

## 啟動

建議 Node.js 22 LTS 與 npm。

```sh
npm ci
npm run dev
```

正式環境與離線驗證：

```sh
npm test
npm run build
npm run preview
npx playwright install chromium
npm run test:e2e
```

開啟終端顯示的網址。PWA 僅在正式建置啟用；使用 HTTPS 或 localhost。手機要使用同網路可存取的 HTTPS 部署網址，手機上的 localhost 並非電腦。

## 玩法

左右滑動，每次換一條跑道；桌機使用方向鍵。音名與調性顯示於上方，跑進對應級數的答案門。初始每題4秒，答對100分與5金幣，每5題速度增加初始值的10%，上限3.5倍。換道需要0.16秒，碰撞以實際位置判定；兩道中間不算進入答案門。

單一調性、自訂混合與十二大調隨機均可選。混合模式至少保留一個調性。無道具模式仍可收集金幣。有道具模式包含一次性護盾、8秒減速40%的沙漏、10秒雙倍得分閃電。道具／金幣每題最多一個，在題目路程38%時到達；最快速度下，撿到後仍有約0.71秒可換道，跨兩道需要0.32秒。錯答使用護盾不加分，連擊歸零。

暫停、切到背景或視窗失焦會凍結時間，回來須手動繼續。暫停中重新開始或返回首頁會先結算目前金幣。一般關閉頁面／系統終止尚未結束的遊戲不結算。

## 模組

| 位置 | 責任 |
| --- | --- |
| `src/engine/game.js` | 無 DOM、無 Three.js 的狀態機、時間、碰撞、計分及效果 |
| `src/engine/input.js` | Pointer Events 滑動、鍵盤與背景暫停 |
| `src/theory/note-degree.js` | 十二大調的音名拼寫與獨立出題介面 |
| `src/data/config.js` | 平衡參數、角色、地圖與道具定義 |
| `src/render/` | 角色、動畫、循環場景、答案門與 Three.js 顯示 |
| `src/storage/player.js` | 版本化本機存檔與單局結算去重 |
| `src/ui/` | 首頁、HUD、暫停、結算與合成音效 |
| `tests/`、`e2e/` | 核心與手機／PWA 自動化測試 |

遊戲引擎不依賴角色或地圖。新增定義與對應 render factory 即可擴充，無須改動核心引擎。角色的 `modelUrl` 支援 GLB/glTF；奶蛙使用獨立 `gltf-character.js` 載入及 AnimationMixer 奔跑動畫，幾何角色保留作載入失敗的備援。角色資料指定動畫名稱、統一高度與朝向，使用等比縮放。GLB 放入 `public/` 就會被現有建置腳本自動加入離線快取。

新題型實作 `{ id, generate({ keys, previous, rng }) }`，回傳 `{ id, type, key, note, answer, options }`，註冊至 `QUESTION_TYPES`；其他題型的顯示欄位可由 UI adapter 擴充。引擎透過 `questionType` 選用，第一版介面只提供音名轉級數。

## 本機存檔

LocalStorage key：`melo-run.player.v1`。包含 `version`、`coins`、`records`、`keyRecords`、`modeRecords`、已解鎖與使用中的角色／地圖、`settings` 與已結算的 `settledRuns`。同一局 ID 最多入帳一次。最高分依模式與所選調性組合分開；`keyRecords` 記錄每局在各調性獲得的分數小計之最高值。設定與累積金幣會跨重新載入保留。儲存失敗時顯示提示，遊戲仍可進行。

`PlayerStore` 為獨立資料存取邊界；接入雲端時以相同介面替換。此版 schema 為 v1，未知版本與無法解析資料會回到預設資料並提示；未來 schema 更新應先加入對應遷移，避免覆寫舊資料。金幣沒有付費與購買邏輯，未解鎖項目預留給未來開發。

## GitHub Pages

1. 將專案推送至 GitHub repository 的 `main` 分支。
2. Repository Settings → Pages → Source 選擇 **GitHub Actions**。
3. `.github/workflows/deploy.yml` 自動安裝、執行核心測試、建置與部署 `dist/`。

Vite 使用相對 base `./`，可部署在 repository 子路徑。Service Worker 和 manifest 使用相同路徑範圍。瀏覽器端測試可另外執行 `npm run test:e2e`；CI 預設核心測試與建置，避免將 WebGL 軟體模擬效能當作實機效能。

## PWA 與 iPhone 待實機驗證

首次連線載入成功並完成 Service Worker 安裝後，應能離線開啟遊戲。更新會在下次重開頁面生效；遊玩中不強制重載。iPhone Safari 使用「分享 → 加入主畫面」安裝，沒有自動安裝提示。

下列項目必須在真實 iPhone 上測試，不能以 Chromium 自動化結果代替：

- Safari 加入主畫面後的圖示、獨立視窗與啟動畫面。
- 飛航模式冷啟動、iOS 快取回收及長時間離線。
- 瀏海／動態島、底部安全區、Safari 工具列伸縮與橫直向切換。
- 真實手指的快速連續滑動、邊緣手勢、下拉更新抑制。
- 鎖屏、來電、切換 App 後暫停與手動恢復。
- 靜音模式、音效解鎖、音訊中斷後恢復。
- 各代 iPhone 的幀率、發熱與長時間遊玩記憶體。

本機記錄會受到瀏覽器資料清除及儲存政策影響。此版本尚未提供雲端備份。

## 開發環境與模組

使用 Node.js 22 或更新的 LTS 版本；`npm ci` 安裝鎖定版本，`npm run dev` 開發，`npm test` 核心測試，`npm run build` 正式建置。首次執行瀏覽器測試先執行 `npx playwright install chromium`，再執行 `npm run test:e2e`。

| 位置 | 責任 |
| --- | --- |
| `src/engine/` | 狀態、計時、碰撞、計分與輸入，不依賴 Three.js |
| `src/theory/` | 十二大調及獨立題型註冊表 |
| `src/data/config.js` | 平衡參數與角色、地圖、道具資料 |
| `src/render/` | 場景、角色、動畫、地圖與 GLB/glTF 載入 |
| `src/storage/` | 版本化本機存檔及單局結算 |
| `src/ui/` | 首頁、HUD、結算與音效 |
| `scripts/build-sw.js` | 依正式產物產生完整離線快取清單 |
| `tests/`、`e2e/` | 核心規則與 Chromium 手機尺寸自動化測試 |

新增角色／地圖可延伸渲染工廠並註冊資料，不需要修改 `engine`。角色 `modelUrl`、`animation`、`height`、`rotationY` 控制模型與動畫；地圖 `modelUrl` 代表長12個世界單位的循環區塊。Three.js 內建的 MeshoptDecoder 已隨程式打包，無外部 CDN 解碼依賴。

暫停畫面的重新開始／返回首頁都會先結算已收集金幣；直接關閉或重載未結束的一局不保留該局進度。`settledRuns` 保留結算 ID 以避免重複入帳，未來雲端同步時應移到伺服器交易帳本。

## 本次驗證結果

2026-11-28：正式建置成功；11 項核心測試、4 項 Chromium 瀏覽器測試全部通過。驗證了 390×844、320×568 手機尺寸、合成滑動事件、鍵盤答題、得分與金幣、暫停／恢復／重開、設定重載，以及 Service Worker 安裝後的離線重新載入與啟動遊戲。並人工檢查自動化產生的首頁、窄螢幕與遊玩截圖。建置的 Three.js 分塊約578 kB（gzip 約147 kB），Vite 仍提示大型分塊，未以調高警告門檻隱藏。

瀏覽器測試使用桌機 Chromium 的手機視窗與軟體 WebGL；滑動測試是合成 Pointer Events，不代表真實 iOS 觸控已驗證。互動瀏覽器宿主在此環境無法連線，未能開啟可手動操作的瀏覽器；已使用測試用 Chromium 實際執行遊戲。尚未推送 GitHub 或建立公開部署。

## 工作室圖示

安裝圖示與 favicon 使用使用者提供的工作室跑酷角色原圖；原始 PNG 保存在 `assets/branding/app-icon-source-v3.png`。`public/` 中的 studio-v3 檔案為同一原圖的 512、192、180 與32像素縮圖，不重新繪製。圖片自帶圓角，因此 manifest 僅宣告 `any`，不將它標示為需要滿版安全區的 `maskable` 圖示。新版使用不同檔名，並隨正式建置加入離線快取；已安裝裝置上的圖示更新仍須實機確認。


## 奶蛙模型優化與測試（2026-11-30）

主要角色已換為奶蛙。沿用既有角色 ID `melo`，因此玩家紀錄、金幣與設定不需遷移。模型準備好才啟用開始按鈕；載入失敗則使用原幾何角色。未改動題庫、碰撞、速度、道具或計分規則。

原始備份：`assets/models/original/sunny-wobble-original.glb`，與使用者提供的 GLB 完全相同，僅保留本機並已加入 .gitignore；不會上傳公開 GitHub。SHA-256：`7838aa592d8c5e74598041ac97522121409fd85f26508ee5efbc4f599751aac6`。正式模型：`public/models/sunny-wobble.glb`。備份位於 public 外，不會進入網站或離線下載。

| 版本 | bytes | MB（十進位） |
| --- | ---: | ---: |
| 原始 GLB | 8,741,176 | 8.741 |
| 1024 PNG | 3,205,636 | 3.206 |
| 1024 無損 WebP | 3,531,716 | 3.532 |
| 1024 無損 WebP＋Meshopt | 2,631,116 | 2.631 |
| **採用：1024 PNG＋Meshopt** | **2,305,068** | **2.305** |

總體積減少73.63%。原始檔主要來源：三張2048 PNG為6,856,676 bytes（78.44%），動畫1,097,136 bytes（12.55%）、網格512,116 bytes（5.86%）、JSON272,528 bytes、骨架矩陣2,688 bytes，其餘標頭與padding32 bytes。詳細資料見 `reports/model-size-breakdown.json`。

三張貼圖（base color、normal、metallic/roughness）均以 Lanczos3 降至1024；保留PNG原有的顏色通道與材質設定，沒有再做有損色彩編碼。估計RGBA8含完整mipmap的三張貼圖記憶體由64 MiB降至16 MiB，這是理論估算，並非iPhone實測。降低解析度必然損失細節，已檢查遊戲尺寸截圖；模型色調與輪廓維持原樣。

未執行 simplify、weld、reorder、quantize 或動畫重採樣。三角面仍為10,464，42個骨骼節點與全部6段動畫保留。優化腳本逐項比對網格屬性、動畫時間／數值及三角形面集合；Meshopt可能循環排列同一面的索引，但不改變繞向或拓樸。`Running` 長0.633333秒，原地循環，不移除骨盆擺動；遊戲以等比縮放及外層旋轉對齊原有跑道，保留身體比例與翹臀造型。

壓縮選擇：

- **Meshopt**：可壓縮網格、動畫與其他buffer，採無損資料編碼；Three.js以本機打包的MeshoptDecoder解碼，已通過實際載入及離線測試。
- **Draco**：主要處理網格，原模型動畫資料比網格更大，因此這次未選用，也未宣稱量測其壓縮體積。
- **無損WebP**：已實際比較，本模型比PNG更大，故不採用。
- **KTX2/Basis**：可降低GPU貼圖記憶體，但需要轉碼器及額外的畫質／裝置支援驗證。本次PNG＋Meshopt已達1～3 MB目標，先採保守方案；未宣稱已測試KTX2。

參考：[glTF Transform](https://gltf-transform.dev/cli)、[Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)。

格式驗證：原始與解碼後GLB均為0 errors、2 warnings（原檔已有的切線空間及非根skinned mesh警告）。Validator本身不支援驗證Meshopt壓縮buffer，因此另外解碼後再驗證；瀏覽器亦實際成功解碼。完整結果見 `reports/model-validation.json`。

### 載入與FPS結果

測試環境為桌機 Chromium 159、SwiftShader軟體WebGL；手機模擬390×844、DPR2（渲染上限1.75）、9 Mbps下載／80 ms延遲／4倍CPU節流。每次新建瀏覽器context、關閉Service Worker以量測冷載入，奔跑FPS取約6秒樣本，各情境執行一次；不是實體手機或長時間效能測試。

| 情境 | 模型載入至動畫就緒 | 整頁至角色就緒 | 平均FPS | 95百分位幀時間 |
| --- | ---: | ---: | ---: | ---: |
| 原始模型／手機模擬 | 8.391秒 | 8.896秒 | 28.09 | 66.6 ms |
| 優化模型／手機模擬 | 2.250秒 | 2.728秒 | 28.01 | 50.1 ms |
| 優化模型／桌機1440×900、無節流 | 0.131秒 | 0.462秒 | 29.25 | 50.0 ms |

模型載入時間在此模擬下減少約73.2%，FPS大致不變；沒有據此宣稱達到手機60 FPS。動畫正常播放、暫停凍結、重開歸零，手機尺寸下可換道，無JS錯誤，PWA離線可載入奶蛙。數據及截圖見 `reports/model-benchmark.json` 與同目錄PNG。

iPhone Safari／主畫面App的真實下載、GPU FPS、發熱、長時間動畫、記憶體及不同機型表現仍待實機測試。

可重現指令（優化、原始對照驗證及benchmark需要本機原始備份；從GitHub下載專案時，須先自行放入有使用權的原檔）：

```sh
npm ci
npm run model:optimize
npm run model:validate
npm test
npm run build
npm run preview
# 另一個終端機執行
npm run test:e2e
npm run model:benchmark
```

benchmark只暫時將原始檔放在本機dist比較，發布前需再次 `npm run build` 以清除比較檔。

## 角色大廳與新增待機動畫

首頁會先展示目前角色的正面及名稱，再提供調性、模式與開始遊戲；進入跑酷後切換回背後視角。手機採上下排列，小螢幕可捲動；桌機採角色與設定左右並排。共用同一個 WebGL renderer，不會為大廳再次載入模型。返回首頁會回到角色展示區。

`CHARACTERS` 仍是角色定義來源；`lobby.rotationY`、`lobby.tagline` 及 `lobby.idle.bones` 控制正面朝向、介紹與待機骨骼對應。未來新增角色定義、加入玩家的 `unlockedCharacters`，大廳就會顯示可選角色按鈕，選擇會寫入既有玩家存檔。只有一個角色時不顯示多餘切換按鈕。遊戲引擎不需改動。

這次新增的 `LobbyIdle` 是在遊戲載入時產生的4秒循環骨骼動畫，程式位於 `src/render/lobby-animation.js`；以角色原始站姿為基礎，輕微轉動上身、頭與雙臂，根節點與腳部不位移。切換跑酷時停用待機並恢復原始 `Running` 動畫，暫停仍凍結奔跑。原始備份及2.31MB優化GLB均未重新寫入或改動。系統設定偏好減少動態效果時，大廳保留靜態站姿。

同樣方式可另外製作招手、點頭、答對慶祝等動作；若要匯出為可供其他軟體使用的GLB動畫片段，需另行烘焙及驗證。複雜的全身接觸、跳躍翻滾或舞蹈需要專門的動畫製作與檢查，不以播放速度變更冒充新動畫。

本次大廳驗證：14項核心測試與7項Chromium瀏覽器測試通過；已檢查390×844、320×568與1280×850截圖。驗證正面／背面朝向、待機播放、奔跑暫停、返回大廳自動回到展示區、離線模型載入，仍僅使用一個WebGL canvas。真實iPhone的排版與動作流暢度待實機確認。
