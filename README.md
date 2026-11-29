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

遊戲引擎不依賴角色或地圖。新增定義與對應 render factory 即可擴充，無須改動核心引擎。角色的 `modelUrl` 支援 GLB/glTF，以 GLTFLoader 載入；目前使用幾何角色與獨立肢體動畫。外部模型應以公尺為單位、腳底原點、面向 -Z，並另外整合其動畫片段；地圖可在獨立地圖模組加入模型。GLB 資產加入時也須擴充 PWA 的 `globPatterns` 以支援離線。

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

新增幾何角色／地圖可延伸渲染工廠並註冊資料，不需要修改 `engine`。角色設定 `modelUrl` 可載入 GLB/glTF 替代模型；地圖的 `modelUrl` 代表長12個世界單位的循環區塊。GLB 目前載入靜態場景，動畫播放可在獨立 `animations.js` 加入 AnimationMixer；第一版幾何角色已有奔跑動畫。外部模型與貼圖若要離線使用，應放入 `public/`，使建置流程一併快取。

暫停畫面的重新開始／返回首頁都會先結算已收集金幣；直接關閉或重載未結束的一局不保留該局進度。`settledRuns` 保留結算 ID 以避免重複入帳，未來雲端同步時應移到伺服器交易帳本。

## 本次驗證結果

2026-11-28：正式建置成功；11 項核心測試、4 項 Chromium 瀏覽器測試全部通過。驗證了 390×844、320×568 手機尺寸、合成滑動事件、鍵盤答題、得分與金幣、暫停／恢復／重開、設定重載，以及 Service Worker 安裝後的離線重新載入與啟動遊戲。並人工檢查自動化產生的首頁、窄螢幕與遊玩截圖。建置的 Three.js 分塊約578 kB（gzip 約147 kB），Vite 仍提示大型分塊，未以調高警告門檻隱藏。

瀏覽器測試使用桌機 Chromium 的手機視窗與軟體 WebGL；滑動測試是合成 Pointer Events，不代表真實 iOS 觸控已驗證。互動瀏覽器宿主在此環境無法連線，未能開啟可手動操作的瀏覽器；已使用測試用 Chromium 實際執行遊戲。尚未推送 GitHub 或建立公開部署。

## 工作室圖示

安裝圖示與 favicon 使用使用者提供的工作室跑酷角色原圖；原始 PNG 保存在 `assets/branding/app-icon-source-v3.png`。`public/` 中的 studio-v3 檔案為同一原圖的 512、192、180 與32像素縮圖，不重新繪製。圖片自帶圓角，因此 manifest 僅宣告 `any`，不將它標示為需要滿版安全區的 `maskable` 圖示。新版使用不同檔名，並隨正式建置加入離線快取；已安裝裝置上的圖示更新仍須實機確認。
