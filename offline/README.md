# GG 離線樁號

**[下載 CAD 離線版 ZIP](https://github.com/licni/show_me_the_miles/raw/refs/heads/main/offline/GG_Milestone_Offline_v001.zip)** · [安裝說明](GG_Milestone_Offline/INSTALL.txt) · [指令速查](GG_Milestone_Offline/README.txt)

適用於 Windows 上的 progeCAD 2021、AutoCAD 2015。圖面單位採公尺，座標採 TWD97／TM2 121 分帶。

ZIP 檔名中的 v001、v002 等流水號隨打包遞增。解壓後的資料夾名稱固定為 GG_Milestone_Offline。請從本頁上方下載最新版本。

## 第一次安裝時，第二個視窗要選什麼？

1. 完整解壓 ZIP。在 CAD 輸入 `APPLOAD`，選取 `GG_Milestone_Offline\GG_COORD_MILE_OFFLINE.lsp`，按「載入」。
2. **若立刻又跳出選檔視窗，即使沒有提示，也請選道路索引。** 回到剛才放 LSP 的資料夾，打開旁邊的 `data` 資料夾，選 `index.ggd`，按「開啟」。若已顯示「已載入」，可略過這一步。
3. 看到「GG 離線樁號 2.8.4 已載入」後，輸入 `GGDIAG` 核對資料路徑，再輸入 `GG`。

**找到兩個 index.ggd 時，以剛才載入的 LSP 位置為準。** 例如 LSP 在 `C:\GG_Milestone_Offline\`，就選 `C:\GG_Milestone_Offline\data\index.ggd`。不要選其他解壓副本或舊版備份中的同名檔。程式讀取成功後會記住位置。若選錯或按了取消，請重新載入正確的 LSP，並用 `GGDIAG` 確認。

## 更新電腦上的版本

1. 關閉 CAD。把原本的 GG_Milestone_Offline 資料夾改名備份。若有自訂 DWG 範本，請另外留存。
2. 下載 ZIP，完整解壓到原來的位置。請確認 LSP、DWG 和 data 目錄在同一層，避免新舊圖塊資料混用。
3. 用 APPLOAD 載入 GG_COORD_MILE_OFFLINE.lsp，執行 GGDIAG，確認資料路徑和 VERSION.txt 相符。
4. 輸入 GG 插入標記。要更新現有圖面，請先另存副本，再執行 GGUPDATE，逐一核對交叉口和廢止路段。

直接下載上方 ZIP 即可，GitHub 的原始碼資料夾不含離線圖塊。CAD 保留 20 公尺選路範圍，框內僅顯示樁號。改道段依公告和地圖推估，精度限制同網站。

## 維護

重新匯入政府道路資料前，請先依[樁號資料品質與校正紀錄](../docs/MARKER_QUALITY.md)檢查新舊錨點與道路線形的合理性。既有異常修正須保留，直到取得並驗證可靠的新資料。

道路資料統一來自本儲存庫的 data/manifest.json 及其 JSON 分片。道路 ID 同時用在舊圖面 XDATA，移除道路須留空原編號，不得重排或重用。網站、CAD 都不依賴另一個儲存庫。

在儲存庫根目錄用 Node.js 22.14 以上和 Python 3.10 以上執行 `node offline/build.mjs`。程式會驗證分片雜湊、重建中英文 LSP、產生 500 公尺 GGO5 圖塊、測試，再替換 ZIP。測試失敗會保留上一個 ZIP。若後續公告改動控制點，請一併更新 source/test-engine.mjs 的案例。

解壓後的 VERSION.txt 記錄網站資料索引的 SHA-256。使用者下載更新時請一律整包替換。模擬測試涵蓋 LISP 運算與圖元操作，實際宿主的選單、字型與 DWG 存檔仍需在 CAD 內驗證。
