# GG 離線樁號

**[下載 CAD 離線版 ZIP](https://github.com/licni/show_me_the_miles/raw/refs/heads/main/offline/GG_Milestone_Offline_v001.zip)** · [安裝說明](GG_Milestone_Offline/INSTALL.txt) · [指令速查](GG_Milestone_Offline/README.txt)

適用於 Windows 上的 progeCAD 2021、AutoCAD 2015。圖面單位採公尺，座標採 TWD97／TM2 121 分帶。

ZIP 檔名中的 v001、v002 等流水號隨打包遞增。解壓後的資料夾名稱固定為 GG_Milestone_Offline。請從本頁上方下載最新版本。

## 更新電腦上的版本

1. 關閉 CAD。把原本的 GG_Milestone_Offline 資料夾改名備份。若有自訂 DWG 範本，請另外留存。
2. 下載 ZIP，完整解壓到原來的位置。請確認 LSP、DWG 和 data 目錄在同一層，避免新舊圖塊資料混用。
3. 用 APPLOAD 載入 GG_COORD_MILE_OFFLINE.lsp，執行 GGDIAG，確認資料路徑和 VERSION.txt 相符。
4. 輸入 GG 插入標記。要更新現有圖面，請先另存副本，再執行 GGUPDATE，逐一核對交叉口和廢止路段。

直接下載上方 ZIP 即可，GitHub 的原始碼資料夾不含離線圖塊。CAD 保留 20 公尺選路範圍，框內僅顯示樁號。改道段依公告和地圖推估，精度限制同網站。

## 維護

道路資料統一來自本儲存庫的 data/manifest.json 及其 JSON 分片。道路 ID 同時用在舊圖面 XDATA，移除道路須留空原編號，不得重排或重用。網站、CAD 都不依賴另一個儲存庫。

在儲存庫根目錄用 Node.js 22.14 以上和 Python 3.10 以上執行 `node offline/build.mjs`。程式會驗證分片雜湊、重建中英文 LSP、產生 500 公尺 GGO5 圖塊、測試，再替換 ZIP。測試失敗會保留上一個 ZIP。若後續公告改動控制點，請一併更新 source/test-engine.mjs 的案例。

解壓後的 VERSION.txt 記錄網站資料索引的 SHA-256。使用者下載更新時請一律整包替換。模擬測試涵蓋 LISP 運算與圖元操作，實際宿主的選單、字型與 DWG 存檔仍需在 CAD 內驗證。
