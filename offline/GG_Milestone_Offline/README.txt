GG 離線樁號 2.8.4 使用說明

在 progeCAD／AutoCAD 圖面上插入標記，自動查詢並填入 TWD97 座標與道路樁號。
完全離線計算，不需網路。第一次安裝請先看 INSTALL.txt；CAD 內輸入 GGHELP 可看到與本說明相同的內容。

【首次載入】
APPLOAD 選 LSP 後，若立即再跳出選檔視窗，請回到剛才的 LSP 所在資料夾，
進入 data，選 index.ggd。若有兩份，請選與該 LSP 同一套的資料，輸入 GGDIAG 核對路徑。

【資料更新】
本套件由 show_me_the_miles 網站道路資料產生。資料版本見 VERSION.txt。
改道路段依交通部公告及國土測繪中心臺灣通用電子地圖推估，非實測。
縣185甲依改道公告至19K+969。CAD 只顯示樁號，20 公尺內才列入候選。
更新時另解壓到新資料夾，重新載入 LSP。用 GGDIAG 確認路徑和版本。
舊圖先另存副本，再執行 GGUPDATE 核對路口選擇與廢線附近的標記。
最新版 https://github.com/licni/show_me_the_miles/tree/main/offline

【檔案】
GG_COORD_MILE_OFFLINE.lsp      主程式（中文提示）
GG_COORD_MILE_OFFLINE_EN.lsp   主程式（英文提示，中文顯示異常時改用；兩者只載入一個）
GG_COORD_MILE_V4.dwg           圖塊範本（圓圈、叉叉、箭頭、框框）
GG_COORD_MILE_V4.dxf           同一範本的 DXF 版
data\                          離線道路資料（index.ggd 與 t*.ggd）

INSTALL.txt                    第一次安裝說明（從放置資料夾到開始使用）

【指令】
GG        插入標記＋框框：選類型 [圓圈C／叉叉X／箭頭A]（Enter＝沿用上次），再點位置；
          路口會列出道路，輸入編號。
GGX       直接插入叉叉（交叉點為讀取點）。
GGARROW   直接插入箭頭：先點尖端，再點尾端方向（Enter＝預設）。
GGUPDATE  立即更新全部標記的 X、Y、樁號；需要選路時會詢問。
GGSAVE    更新後存檔。
GGAUTO    開啟存檔自動更新（Ctrl+S／QSAVE／SAVE／SAVEAS 存檔前先更新）。
GGOFF     關閉存檔自動更新，還原原本存檔指令。
GGSHOW    暫時顯示畫面內各標記的道路中心線與採用的投影點（重畫或縮放後消失）。
GGDIAG    診斷問題，回報時請貼上完整輸出。
GGHELP    顯示使用說明。

【第一次使用】
・解壓縮後保持資料夾完整：GG_COORD_MILE_OFFLINE.lsp、GG_COORD_MILE_V4.dwg、data 資料夾放在一起。
・用 APPLOAD 載入 GG_COORD_MILE_OFFLINE.lsp；加入「啟動組」可讓每張圖自動載入。
・若跳出選檔視窗要你指定 index，選資料夾內的 data\index.ggd。
・圖塊範本：自動使用資料夾內的 GG_COORD_MILE_V4.dwg；若要你選取，就選它
  （或你自己修改過的範本 DWG）。
・圖面座標須為 TWD97（121 分帶，公尺）。
・更新版本時，整個資料夾一起替換（LSP 與 data 一起）。
・AutoCAD 若跳出安全性警告，把本資料夾加入「選項 > 檔案 > 信任的位置」。

【錯誤排除】
・[NO MILEAGE]：20 公尺內沒有樁號；不需要時，清空框框的 LABEL 或刪除該組標記與框框。
・[CHOOSE ROAD]：執行 GGUPDATE 選擇道路。
・[NO POINT LINK]：標記與框框配對失效，刪除該組後用 GG 重新插入。
・存檔沒有更新樁號：先輸入一次 GGAUTO，或改用 GGSAVE。
・載入時出現「資料版本不符」：LSP 與 data 不是同一包，請整個資料夾替換。
・命令列出現「U+6A01」這類代碼而不是中文：改載入 GG_COORD_MILE_OFFLINE_EN.lsp。
・其他錯誤：執行 GGDIAG，把輸出完整回報。

查詢結果是依道路圖資與樁位校準推估，不是現地測量成果。
