# Melo Run｜迷錄樂理跑酷

Melo Music Studio 迷錄音樂工作室的手機優先 3D 樂理無盡跑酷。採 Vite、JavaScript 與 Three.js，無後端；GLB角色與工作室搭配程式化街景。沒有商店、登入或線上排行榜。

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

左右滑動，每次換一條跑道；桌機使用方向鍵。音名與調性顯示於上方，跑進對應級數的答案門。初始每題4秒，答對100分與5金幣，每累積答對5題，基礎速度增加0.1倍，無最高速度上限；實際速度平滑追上基礎速度。換道需要0.16秒，碰撞以實際位置判定；兩道中間不算進入答案門。

單一調性、自訂混合與十二大調隨機均可選。混合模式至少保留一個調性。無道具模式仍可收集金幣。有道具模式包含8秒減速40%的沙漏、10秒雙倍得分閃電。道具／金幣每題最多一個，在題目路程38%時到達；5倍速度下，撿到後仍有約0.496秒可換道，跨兩道需要0.32秒。兩種模式錯答均立即結束。單局達10,000分立即通關；調性按各自單局最高得分記錄通關，未通關半透明、已通關加亮並顯示勾號。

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

## 迷錄夜巷 Melo Night Alley（2026-11-30）

目前預設跑酷環境改為獨立的 `meloNightAlley`，不新增地圖選擇介面。大廳仍保留原本淺色日系UI；僅在夜間跑酷增加HUD對比度。跑酷中的奶蛙以1.35倍視覺比例顯示，大廳維持原比例；沒有改變跑道中心、角色碰撞判斷、題目、計分、道具、存檔或PWA的既有規則。

- `src/render/street-map.js`：保留原始城市地圖。
- `src/render/night-alley.js`：夜巷建築、窗光、盆栽、串燈及工作室配置。
- `src/render/map.js`：地圖工廠；新增地圖不需改動遊戲引擎。
- `src/render/instance-pool.js`：固定GPU緩衝區與鏡頭裁切。
- `src/render/maps-layout.js`：區塊循環及模型比例／地面校正。
- `src/render/render-quality.js`：根據幀率調整3D渲染解析度，不影響遊戲時間。

`DEFAULT_MAP_ID` 決定此原型的環境。現階段不讀取或改寫玩家存檔內的地圖選擇，因此舊記錄、角色、金幣及設定保留。未來加入地圖選擇UI時，可由該UI接上 `MAPS` 與既有存檔欄位。

### 工作室模型與備援

原始Meshy GLB已完整備份在本機 `assets/models/original/melo-studio-original.glb`，不進入公開GitHub或網站。SHA-256：`960ed6f4a4aa246e2400f940cc171f0127b59633b2f67c41fcfb7e588ccfb097`。

| 版本 | 檔案大小 |
| --- | ---: |
| 原始（三張4096×4096 PNG） | 44,531,516 bytes／44.53 MB |
| 手機PNG＋Meshopt（三張2048×2048） | **7,645,468 bytes／7.65 MB** |
| 比較用無損WebP＋Meshopt（三張2048×2048） | 12,302,688 bytes／12.30 MB |

採用較小的PNG版本，保留全部8,450面、原始材質設定及三個貼圖用途（底色、法線、metallic/roughness），沒有減面或重新設計貼圖。2048下採樣會減少細部像素，但沒有額外使用有損圖片編碼。已以四向渲染檢查招牌、玻璃窗內吉他與建築輪廓；完整4096原檔仍可在本機回復。估計三張RGBA8含mipmap貼圖記憶體從256 MiB降至64 MiB，僅為理論估算。

模型本身朝+Z的正面已確認；載入後依包圍盒等比校正為6公尺寬、落在0.1公尺人行道高度。兩側朝向跑道及玩家接近方向，旋轉後最近邊界距中心線3.95公尺；路面半寬3.5公尺，保留0.45公尺退縮。沒有把建築推入三條跑道。

`GLTFLoader`只載入與解碼一次工作室，兩棟工作室由同一批 `InstancedMesh` 共用幾何與原材質。手機版本位於 `public/models/melo-studio.glb`，現有MeshoptDecoder可直接解碼，不需新增CDN依賴。若模型下載或解析失敗，保留舊城市作備援，遊戲仍可進行；在模型準備期間也可使用舊城，不會因夜巷載入阻塞遊戲。

### 串燈、物件池及渲染

8個18公尺區塊，共144公尺循環。回收點在角色與攝影機後方，重置端位於遠霧之外；路面區塊精確銜接。固定1,136個邏輯實例、19組場景批次，不在每幀建立新的模型。可見記錄會緊縮到同一GPU緩衝區，以鏡頭與霧距排除無法看見的幾何，並同步保留各實例顏色。

黑色吊線採下垂曲線，燈泡位置帶固定的不規則偏移；燈泡及窗光使用低成本自發光外觀，柔光使用小型透明光暈與地面光斑。只有一盞半球環境光及一盞方向光，無逐燈泡即時光源、無陰影貼圖或Bloom後製。暖色環境保持建築與角色可辨識。道路使用程式生成的水泥顆粒／裂紋貼圖，紅磚、窗格、遮雨棚、陽台、商店招牌與植栽交錯配置，不會把工作室複製成整條相同建築。

手機初始DPR上限1.5，桌機1.75；低幀率時每3秒最多降一級，最低0.85，高幀率持續後才緩慢回升。HUD為DOM文字，不受3D解析度降低影響。這是渲染調整，不會讓遊戲加速、減速或改變反應時間。

### 測試與效能限制

瀏覽器測試涵蓋工作室正常載入與失敗備援、夜間跑道淨空、1.35倍角色、換道、答題、暫停、大廳返回、奶蛙與夜巷離線載入。單元測試涵蓋1,000次區塊更新仍維持固定實例、循環接縫、退縮距離、方向、地面校正、裁切後顏色與解析度控制。

| 測試環境 | 平均FPS | 95百分位幀時間 | 備註 |
| --- | ---: | ---: | --- |
| SwiftShader軟體WebGL，手機尺寸／4倍CPU節流 | 22.48 | 66.7 ms | 加入裁切前17.84 FPS；未達30 FPS，不作手機GPU表現推論 |
| SwiftShader軟體WebGL，桌機1280×850 | 16.62 | 99.9 ms | 未達目標，軟體渲染限制明顯 |
| **Apple M1／ANGLE Metal，390×844、DPR1.5／4倍CPU節流** | **59.55** | **16.7 ms** | 20秒實際跑酷樣本，非iPhone實機 |

Metal手機模擬另套用9 Mbps／80 ms網路條件，整頁至模型就緒約9.52秒，工作室請求約8.77秒，模型只要求一次（效能測試關閉Service Worker以量冷載入）。20秒內答對5題、500分，固定實例數不變；渲染約23～25 Draw Calls，裁切後約3.3～4.2萬三角面。效能數據與對照截圖僅存本機 `reports/`。

不能將M1桌機GPU或SwiftShader結果當成iPhone效能保證。真實iPhone Safari／PWA的60 FPS、高溫或低電量模式下至少30 FPS、長時間發熱、背景切換與快取回收，仍需實機測試。

重現：`npm run studio:optimize` 需要本機原檔；`npm run map:benchmark` 需要先建置並開啟 `npm run preview`。預設使用SwiftShader；在支援Metal的Mac可用 `MELO_GPU=metal MELO_BENCH_PROFILE=mobile npm run map:benchmark`，報告會記錄實際WebGL renderer，不能只根據啟動參數假設已使用硬體加速。

本次最終驗收：20項核心測試、9項Chromium瀏覽器測試通過。原城市備援、夜巷離線載入、角色比例與跑道淨空均有自動化檢查；已檢查工作室四面、手機中央／右跑道與循環效能截圖。未宣稱真實iPhone已達60／30 FPS。


## 視覺精簡與無限節奏更新（2026-12-03）

- 工作室寬度由7.2調至9公尺（上一版1.25倍），朝玩家方向旋轉30度，最近邊界在中心線3.9公尺以外。移除額外直式招牌，GLB與原有木製招牌不變。工作室材質暖色自發光強度0.32，降低背景牆面與窗光亮度，工作室前方鄰屋縮為4.6公尺寬、2.8公尺高並退縮1.3公尺；沒有新增模型或貼圖。
- 分數區固定104×76 CSS像素（矮手機104×56），答對金色加分在區內顯示0.6秒；金幣數字跳動0.3秒。道具只在右上角保留一份生效狀態，沙漏／雙倍附秒數。教學依未暫停的遊戲時間在5秒後淡出。保留音效與減少動態效果偏好。
- 道具生成機率維持每題40%；在可生成沙漏時，沙漏占道具權重5%，雙倍95%。沙漏兩次生成至少相隔60秒遊戲時間；冷卻／生效中只生成雙倍。第一次沙漏可在開局生成。純粹練習維持僅金幣。
- 基礎速度為 `1 + floor(correct / 5) × 0.1`，不封頂。實際基礎速度以0.45秒時間常數平滑追上；沙漏8秒、目標倍率0.6，進入與恢復以0.35秒時間常數平滑過渡，不能刷新或疊加。得分、題庫與LocalStorage v1格式不變。
- 物理更新最大步長1/120秒，精確切在道具與答案邊界；跨題保留當幀剩餘時間。街景使用引擎積分距離，避免畫面移動與判定脫節。換道仍為每道0.16秒；極高速度下反應窗口會自然縮短，沒有保證任意速度下仍適合人類反應的下限。
- `tests/tempo.test.js` 驗證1／2／3／5倍速、道具權重、冷卻、沙漏恢復、暫停與100倍速度長幀跨題。`e2e/tempo.spec.js` 使用測試專用入口執行真實session與engine，正式版不包含測試控制介面。Safari引擎測試使用 `npx playwright test --config playwright.webkit.config.js`；實體iPhone Safari／PWA仍需實機驗證。
- 正式建置執行 `scripts/build-sw.js`，依完整資源內容產生新快取版本。已開啟的舊遊戲不會被強制重載，關閉所有遊戲視窗再開後啟用更新。


修改檔案：
- `src/data/config.js`、`src/engine/game.js`：速度、道具權重、冷卻與邊界判定。
- `src/render/maps-layout.js`、`src/render/night-alley.js`、`src/render/night-textures.js`：工作室比例、鄰屋、暖色材質與移除額外招牌。
- `src/render/scene.js`：街景距離使用遊戲引擎積分結果。
- `src/ui/session.js`、`src/style.css`：精簡HUD、數字動畫、矮手機與減少動態效果樣式。
- `tests/core.test.js`、`tests/tempo.test.js`、`e2e/model.spec.js`、`e2e/tempo.spec.js`、`playwright.webkit.config.js`：更新規則與跨引擎驗證。
- `README.md`：本次參數、檔案與驗證說明。


本次驗證：32項單元測試通過；Chromium完整14項案例通過。最後工作室與矮手機調整後，Chromium／WebKit各重驗9項受影響案例全部通過，WebKit其餘5項既有流程亦通過。包含離線PWA重載、模型失敗備援、1／2／3／5倍速、沙漏恢復，以及HUD與3D答案牌的投影淨空檢查。快取版本為 `melo-run-1bbfe7cdb7a4a387`。實機iPhone觸控與實際FPS仍未驗證；Vite既有Three.js大型分塊警告仍存在。發布由既有 GitHub Pages 工作流程執行，部署結果以 GitHub Actions 為準。

最終SwiftShader量測：手機9 Mbps／80 ms／CPU 4倍降速約22.3 FPS，桌面約17.2 FPS，兩者最後取樣為24 Draw Calls、無腳本錯誤。此為軟體渲染，不能代表iPhone實機FPS。模型檔案大小不變：工作室7,645,468 bytes、萌萌869,084 bytes。完整本機紀錄在 `reports/tempo-validation.json` 與 `reports/night-alley-swiftshader-benchmark.json`。

## 首頁角色選擇：神秘女國中生（2026-12-03）

首頁可直接切換「奶蛙」與「神秘女國中生」，不需解鎖或消耗金幣。新角色以 `availableByDefault` 提供給所有玩家，舊存檔也會顯示；選擇沿用 v1 存檔的 `character` 欄位，保留金幣、紀錄與設定。切換時只載入選用模型，並處理快速連續切換的過期載入結果。

使用者提供的學生模型保留Running與Walking動畫：首頁以0.45倍播放Walking，遊戲使用Running；根骨骼水平位移固定，跑道移動仍由遊戲引擎控制。奶蛙原有待機與奔跑動畫不變。

原檔10,662,404 bytes，經1024×1024 WebP貼圖及Meshopt壓縮後為495,476 bytes，保留3,000個三角面與44個骨骼。正式檔為 `public/models/mystery-student.glb`；可用 `node scripts/prepare-student.js /path/to/source.glb` 重建。原始檔不會被修改或公開提交。

相關檔案：`src/data/config.js`、`src/ui/session.js`、`src/render/gltf-character.js`、`src/style.css`、`scripts/prepare-student.js`、`tests/model.test.js`、`e2e/characters.spec.js`。正式建置會將新角色納入PWA快取。

新角色驗證：33項單元測試、16項Chromium完整案例與5項WebKit角色／動畫／離線案例通過；含舊存檔金幣保留、快速連續選角、重新載入記住選擇及手機／桌面版面。最終資源清理調整已於WebKit重驗，快取版本為 `melo-run-6b8d5b29537a8e5f`。此角色更新透過既有 GitHub Pages 工作流程發布，部署狀態以 GitHub Actions 為準。

## 手機遊戲大廳改版（2026-12-07）

首頁以大型角色舞台為主，保留品牌、累積金幣與設定，將調性及模式移到「樂理挑戰」。首頁摘要可直接進入設定，開始按鈕沿用目前角色與設定進入原本的321倒數流程。底部提供首頁、排行榜、角色收藏、樂理挑戰四個入口；排行榜僅顯示本機個人紀錄與線上功能開發中提示，收藏僅含兩個既有角色，沒有購買功能。

使用深咖啡 `#30231B`、胡桃木 `#4D3528`、復古金 `#D9A54D`、奶油白 `#F3E3C6`、暖灰棕 `#B39B82`。舞台使用既有木質底座、CSS燈泡與柔和光暈，沒有新增模型或背景圖片。採用100dvh、Safe Area padding與visualViewport resize；正常直式手機可直接開始，較小螢幕保留捲動，不裁切內容。

角色鏡頭根據待機姿勢的Bounding Box與舞台範圍，分別檢查寬、高、深度後取景；模型邊界保留約12%的NDC安全餘量。邊界只在載入時取樣計算，鏡頭只在角色／展示區尺寸改變時重新擬合。遊戲角色height與runScale不變。優先使用Idle；無Idle的神秘女國中生採用Walking首幀的自然靜止姿勢加脊椎呼吸，不在大廳播放走路或跑步循環。

首頁支援左右滑動、鍵盤方向鍵、44px箭頭與指示點，切換約120ms淡出及120ms淡入，遵從減少動態效果偏好。Three.js按需載入與解碼選用角色，快取上限兩個角色，只有目前角色加入Scene及更新動畫；非預覽頁清除畫布並暫停3D，頁面隱藏時也停止渲染。PWA維持既有完整離線預快取，因此Service Worker仍會在安裝時快取模型，確保未曾選用的角色也可離線使用。

`src/ui/lobby.js` 的 `LOBBY_CHALLENGES` 只註冊已完成的調性級數；未來題庫需先接上題目引擎及設定頁，再加入註冊表。本次沒有把尚未實作題庫顯示成可遊玩項目。沿用 `melo-run.player.v1`，不新增或重置存檔格式，核心遊戲、題庫及地圖模組不變。

主要修改檔案：
- `src/ui/lobby.js`、`src/ui/lobby.css`：大廳導覽、首頁、挑戰、收藏、個人紀錄與設定。
- `src/ui/session.js`、`src/main.js`：接入大廳與渲染生命週期，保留原本遊玩流程。
- `src/render/lobby-camera.js`、`src/render/lobby-animation.js`、`src/render/gltf-character.js`、`src/render/scene.js`：自動取景、靜止呼吸與有界角色快取。
- `src/data/config.js`、`src/style.css`、`src/ui/theme.js`、`index.html`、`public/manifest.webmanifest`：展示設定、色彩及PWA外觀。
- `tests/lobby-camera.test.js`、`e2e/lobby-hub.spec.js` 與既有UI測試：取景、Safe Area、導覽、資料保存及遊戲回歸。
- `scripts/benchmark-character.js`、`scripts/benchmark-night-alley.js`：適配新的挑戰設定入口。

本次驗證：37項單元測試、21項Chromium完整案例與最終5項大廳補測、21項WebKit完整案例全部通過。驗證320×568、390×844、393×852、1280×850，以及47px頂部／34px底部模擬Safe Area。涵蓋完整取景、實際畫布淡入淡出、滑動選角、導航、設定／金幣／紀錄保存、個人紀錄、單次模型載入、非預覽頁暫停3D、遊戲判定與PWA離線；新版大廳無Console Error。快取版本 `melo-run-197d153fcd4e4da2`。完整本機紀錄：`reports/lobby-hub-validation.json`。

本次不包含線上排行榜後端、額外題庫或購買系統；實體iPhone Safari／PWA手感尚未驗證，既有Three.js大型分塊警告仍存在。尚未部署本次大廳改版。

## 3D 學習闖關

大廳「開始奔跑」維持限時級數跑酷。點「學習闖關」可選樂理、聽力、節奏和調性級數，每類三關。五題中答對三、四、五題分別獲得一、二、三星。學生可自由重練各關。答案門停在前方，滑動或方向鍵換道後確認，也可以直接點選下方答案。第 9 關先聽四拍再跟打四拍，三次誤差在 ±150 ms 內為成功。題目音訊獨立於一般答題音效。未經麥克風收音。

- 練習與綜合闖關每題答對得五枚金幣，整輪結算。錯題最多保留二十題，答對後移除，複習不重複發幣。學習得分不計入原版一萬分通關紀錄。
- 「角色收藏」可用三百枚金幣解鎖原本在夜巷散步的萌萌。沿用 Walking 動畫，選用時隱藏街邊同一角色。奶蛙與神秘女國中生仍免費。
- 「排行榜」可挑戰十二題混合題，預設保留本機前十名。存檔仍使用 melo-run.player.v1，分網域儲存。
- npm test 會執行題庫、結算、排行榜和模型測試。建議使用 Node.js 22.13 以上。npm run build 後可執行 npx playwright test e2e/learning.spec.js 驗證完整闖關和解鎖。

### 選用的線上榜

GitHub Pages 的預設靜態版不需要後端，也不會上傳成績。要開啟線上榜，請在支援後端的同源環境以 server/schema.sql 建立 D1 資料表，將 GET 與 POST /api/rank 交給 server/rank.js 的 rank(request, db)，並於建置前設定 VITE_RANK_URL=/api/rank。受保護的預覽環境可用 VITE_PRIVATE_PREVIEW=1 關閉離線快取註冊。玩家完成綜合闖關且手動選擇送出後才會傳送裝置隨機代號、角色 ID、題組種子與選項。伺服器重算分數，依代號保留最佳，對外僅列出角色、六碼代號與成績。此為練習榜，未提供身分驗證或競賽防作弊。

## 夜巷小跑與角色商店

原創背景曲《夜巷小跑》採 120 BPM，48 秒循環。第一次觸控或按鍵後才啟動，與音效共用 Web Audio，兩個開關分別保存。聽力與節奏教學、對應題目、暫停和切換到背景時會停播，恢復後從原位置繼續。音樂檔與角色縮圖會納入靜態版離線快取。

萌萌和凡凡各售 300 枚遊戲金幣。購買後自動選用，已解鎖角色保留。樂器商店能試背蜂蜜木吉他（150）、櫻桃電吉他（220）及薄荷貝斯（250）。購買後自動裝備，角色共用，可免費更換或卸下。試背不會更動存檔。

跑酷每連答 10 題即進入 10 秒 Fever，觸發當題及期間拾取與答題金幣加倍，不增加積分。暫停凍結倒數，結算顯示已含在總額的額外獎勵。fever.mp3 為原創吉他獨奏，與背景曲同步變速，學習模式不啟用。

若需重新處理凡凡，請使用獲授權的站姿 GLB。缺少模型或縮圖時會自動隱藏凡凡。

```sh
node scripts/prepare-fanfan.js /path/to/standing.glb
node scripts/portrait.js fanfan
npm run build
```

縮圖工具使用 Playwright 的 Chromium，也可指定 CHROMIUM_PATH。跑步與呼吸動畫由角色專用的骨架和蒙皮產生。需要測試購買、跑步和音樂時可執行 npx playwright test e2e/music-shop.spec.js。

### 手機音訊測試

首頁點一下「播放」即可啟動配樂。原曲隨遊戲程式一起載入，避免受保護的網站另外要求音樂檔授權。若 Web Audio 解碼失敗或無法啟動，會嘗試用媒體播放器播放。在設定頁點「換個方式播放」可手動切換，選擇會保存在這台裝置。聽力與節奏題會暫停兩種播放器。開啟遊戲音效後，跑酷和學習答對時都會播放同一個短提示音。

執行 npx playwright test e2e/audio.spec.js e2e/music-shop.spec.js e2e/learning.spec.js 可檢查音訊訊號、切換播放器、題目靜音與答對提示。實體手機還需確認音量、揚聲器或藍牙音訊路由。

### 跑酷動態配樂和結算

限時跑酷從 120 BPM 開始。配樂依平滑處理後的實際跑速在 100 到 170 BPM 之間變化。沙漏會讓速度和打擊樂密度一起下降。一般播放器以播放速率變速，音高也會改變。支援變調的手機備用播放器也會隨速變調。兩者都會按主曲的播放位置加入打擊樂。若裝置無法解碼額外的打擊樂，主曲仍能獨立播放。

overdrive.mp3 包含兩組對齊原曲的四小節打擊樂，左聲道是沙鈴與鈴鼓，右聲道是邦哥鼓和鼓花。執行時分開混音，重回大廳或進入學習模式會恢復原速。結算聲跟隨音效開關。

跑酷結算顯示本輪答對數、金幣、最高曲速及最後一題的音階位置。學習結算可點題號查看詳解，沿用原本的計分與星星規則。執行 npm test 和 npx playwright test e2e/tempo.spec.js 可檢查曲速、沙漏、暫停續播和成績回顧。
