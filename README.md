# 每日 Podcast：GitHub Pages 網站 + Releases 音檔 + RSS

兩檔每日節目（主持：Muse 與林衡）：

- **前沿 AI 每日**：每天深挖最前沿的 AI 能力，盡可能詳細。
- **台灣大事對話**：每天用有趣的反覆對話彙整台灣大事。

架構：**MP3 不進 repo**，放在 GitHub Release 附件（單檔上限 2 GB，不占 repo 大小）；
網站是靜態頁面由 GitHub Pages 託管；RSS feed 是 repo 裡的 XML 檔，enclosure 指向 Release 附件。
repo 必須是 **public**，這樣大家才能打開網站收聽、訂閱 RSS、下載 MP3——這正是「架網站讓大家去聽」的效果。

## Repository 檔案

| 路徑 | 用途 |
|---|---|
| `index.html` | Podcast 網站 |
| `config.js` | GitHub 帳號、repo 與 Release tag |
| `episodes.json` | 19 集的 metadata |
| `episodes.js` | 由 build_feeds.py 產生的網站集數資料 |
| `feeds/` | 兩份 RSS |
| `cover-*.jpg` | 節目封面 |
| `build_feeds.py` | 重新產生 RSS 與集數資料 |

共 19 集：前沿 AI 每日 9 集、台灣大事對話 9 集，以及 1 集特別集（僅在網站上展示）。

## 上架步驟

目前網站已設定為 saint-del-crypto/ai_podcast，音檔預期放在 podcasts-v1 Release。
如需調整設定，編輯 `config.js`，執行 `python3 build_feeds.py` 後將重新產生的檔案 commit + push。

### 3. 開啟 GitHub Pages

repo 頁面 **Settings → Pages → Build and deployment**：Source 選 **Deploy from a branch**，
Branch 選 `main`、資料夾選 `/ (root)`，Save。等一兩分鐘，網站就上線了：

```
https://saint-del-crypto.github.io/ai_podcast/
```

或用 CLI：

```bash
gh api repos/saint-del-crypto/ai_podcast/pages -X POST \
  -f "source[branch]=main" -f "source[path]=/"
```

### 4. 建立 Release 並上傳 19 個 MP3

網頁版：repo 頁面右側 **Releases → Create a new release**，Tag 填 `podcasts-v1`
（要和 config.js 的 `RELEASE_TAG` 一致），標題隨意（例如「Podcast 音檔」），
把 `release-assets/` 裡 19 個 MP3 全部拖到附件區，Publish release。

或用 CLI（一次上傳全部）：

```bash
gh release create podcasts-v1 /path/to/podcast-github/release-assets/*.mp3 \
  --repo saint-del-crypto/ai_podcast \
  --title "Podcast 音檔" --notes "每日 Podcast MP3 附件"
```

### 5. 驗證

- 網站：`https://saint-del-crypto.github.io/ai_podcast/` 打開，任一集按播放能出聲。
- RSS：`https://saint-del-crypto.github.io/ai_podcast/feeds/frontier-ai.xml`
  與 `.../feeds/taiwan-news.xml` 打開是 XML，把連結貼到 Apple Podcasts / Spotify /
  任何 Podcast App 的「以 URL 訂閱」即可訂閱。
- 單集 MP3 直連格式：
  `https://github.com/saint-del-crypto/ai_podcast/releases/download/podcasts-v1/frontier-ai-2026-12-22.mp3`

如果網站能開但播放沒聲音，通常是 Release 還沒建、tag 名稱和 config.js 不一致，
或 config.js 改完忘了重跑 `python3 build_feeds.py` 就上傳。

## 之後加新集數

1. 新 MP3 命名為 `frontier-ai-YYYY-MM-DD.mp3` / `taiwan-news-YYYY-MM-DD.mp3`，
   上傳到同一個 Release：
   ```bash
   gh release upload podcasts-v1 frontier-ai-2027-01-01.mp3 --repo saint-del-crypto/ai_podcast
   ```
   （集數變多時也可以每月開新 tag，例如 `podcasts-2027-01`；那就在 episodes.json
   該集加 `"release_tag": "podcasts-2027-01"`，不用改 config.js。）
2. 在 `episodes.json` 最前面加一筆（series、date、title、filename、duration_sec、size_bytes），
   儲存檔案。
3. 執行 `python3 build_feeds.py`，把更新後的 `episodes.json`、`episodes.js` 與 `feeds/` commit + push。
   網站和 RSS 訂閱者就會自動看到新集。

## 注意

- repo 是 public = 任何人都能收聽、下載、訂閱，這是刻意的（讓大家去聽）。
  若之後想改私人，GitHub Pages 與 Release 附件就無法公開存取，網站會失效。
- 封面圖 `cover-frontier-ai.jpg` / `cover-taiwan-news.jpg` 已附在 repo 根目錄，
  RSS 的 itunes:image 會指向它們；想換圖直接覆蓋同名檔案即可。
- 每天兩集約增加 19 MB 的 Release 附件，這不占 repo 空間，長期放著沒問題。
