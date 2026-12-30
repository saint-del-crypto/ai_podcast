# 每日 Podcast：GitHub Pages 網站 + Releases 音檔 + RSS

兩檔每日節目（主持：Muse 與林衡）：

- **前沿 AI 每日**：每天深挖最前沿的 AI 能力，盡可能詳細。
- **台灣大事對話**：每天用有趣的反覆對話彙整台灣大事。

架構：**MP3 不進 repo**，放在 GitHub Release 附件（單檔上限 2 GB，不占 repo 大小）；
網站是靜態頁面由 GitHub Pages 託管；RSS feed 是 repo 裡的 XML 檔，enclosure 指向 Release 附件。
repo 必須是 **public**，這樣大家才能打開網站收聽、訂閱 RSS、下載 MP3——這正是「架網站讓大家去聽」的效果。

## 這個資料夾裡有什麼

| 路徑 | 用途 | 要上傳到哪 |
|---|---|---|
| `site/` | 網站本體（index.html、config.js、episodes.js、封面、feeds/） | **把 `site/` 裡面的內容**放到 repo 根目錄 |
| `feeds/` | 兩份 RSS（與 `site/feeds/` 相同，方便單獨查看） | 已包含在上面，不必重複上傳 |
| `episodes.json` | 19 集的 metadata（系列、日期、標題、檔名、時長、大小） | repo 根目錄（與 `site/episodes.json` 相同） |
| `build_feeds.py` | 依 config + episodes.json 重新產生 RSS 與 episodes.js | repo 根目錄（之後加新集數會用到） |
| `release-assets/` | 19 個改好檔名的 MP3（約 174 MB） | **不要 commit**，上傳到 GitHub Release 附件 |
| `podcast-site.zip` | 上面除 MP3 外的全部打包 | 解壓後照下面步驟操作即可 |

集數：前沿 AI 每日 9 集（2026-12-22～12-30）、台灣大事對話 9 集（同期間）、特別集 1 集
（《冬至晨間：夜最長的一天》，只在網站上，不在 RSS 裡），共 19 集。

## 上架步驟

### 0. 先改設定（最重要，只改一個地方）

打開 `site/config.js`，把三個佔位符換成你的真實值：

```js
const PODCAST_CONFIG = {
  OWNER: "YOUR_GITHUB_USERNAME",   // ← 你的 GitHub 帳號，例如 "andy85670"
  REPO: "YOUR_REPO",               // ← repo 名稱，例如 "daily-podcasts"
  RELEASE_TAG: "podcasts-v1",      // ← MP3 所在的 Release tag，可維持不變
};
```

然後在本資料夾執行，重新產生 RSS 與集數資料（所有連結會自動換成真實網址）：

```bash
python3 build_feeds.py
grep -r "YOUR_" site/ feeds/   # 應該沒有任何輸出；有輸出代表還沒改完
```

### 1. 建立 public repo

網頁版：GitHub 右上角 **+ → New repository**，名稱填上面 `REPO` 的值，選 **Public**，建立。

或用 GitHub CLI：

```bash
gh repo create YOUR_REPO --public
```

### 2. 上傳網站檔案（不含 MP3）

把 `site/` **裡面的內容**（index.html、config.js、episodes.js、episodes.json、
cover-*.jpg、feeds/ 資料夾）加上根目錄的 `build_feeds.py` 和這份 `README.md` 放到 repo 根目錄。
**不要**把 `release-assets/` 裡的 MP3 commit 進去。

網頁版：repo 頁面 **Add file → Upload files**，把上述檔案拖進去（feeds 資料夾一起拖），Commit。

或用 git：

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO.git
cd YOUR_REPO
cp -r /path/to/podcast-github/site/* .
cp /path/to/podcast-github/build_feeds.py /path/to/podcast-github/README.md .
git add . && git commit -m "Podcast site + feeds" && git push
```

### 3. 開啟 GitHub Pages

repo 頁面 **Settings → Pages → Build and deployment**：Source 選 **Deploy from a branch**，
Branch 選 `main`、資料夾選 `/ (root)`，Save。等一兩分鐘，網站就上線了：

```
https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPO/
```

或用 CLI：

```bash
gh api repos/YOUR_GITHUB_USERNAME/YOUR_REPO/pages -X POST \
  -f "source[branch]=main" -f "source[path]=/"
```

### 4. 建立 Release 並上傳 19 個 MP3

網頁版：repo 頁面右側 **Releases → Create a new release**，Tag 填 `podcasts-v1`
（要和 config.js 的 `RELEASE_TAG` 一致），標題隨意（例如「Podcast 音檔」），
把 `release-assets/` 裡 19 個 MP3 全部拖到附件區，Publish release。

或用 CLI（一次上傳全部）：

```bash
gh release create podcasts-v1 /path/to/podcast-github/release-assets/*.mp3 \
  --repo YOUR_GITHUB_USERNAME/YOUR_REPO \
  --title "Podcast 音檔" --notes "每日 Podcast MP3 附件"
```

### 5. 驗證

- 網站：`https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPO/` 打開，任一集按播放能出聲。
- RSS：`https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPO/feeds/frontier-ai.xml`
  與 `.../feeds/taiwan-news.xml` 打開是 XML，把連結貼到 Apple Podcasts / Spotify /
  任何 Podcast App 的「以 URL 訂閱」即可訂閱。
- 單集 MP3 直連格式：
  `https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO/releases/download/podcasts-v1/frontier-ai-2026-12-22.mp3`

如果網站能開但播放沒聲音，通常是 Release 還沒建、tag 名稱和 config.js 不一致，
或 config.js 改完忘了重跑 `python3 build_feeds.py` 就上傳。

## 之後加新集數

1. 新 MP3 命名為 `frontier-ai-YYYY-MM-DD.mp3` / `taiwan-news-YYYY-MM-DD.mp3`，
   上傳到同一個 Release：
   ```bash
   gh release upload podcasts-v1 frontier-ai-2027-01-01.mp3 --repo YOUR_GITHUB_USERNAME/YOUR_REPO
   ```
   （集數變多時也可以每月開新 tag，例如 `podcasts-2027-01`；那就在 episodes.json
   該集加 `"release_tag": "podcasts-2027-01"`，不用改 config.js。）
2. 在 `episodes.json` 最前面加一筆（series、date、title、filename、duration_sec、size_bytes），
   並同步複製到 `site/episodes.json`。
3. 執行 `python3 build_feeds.py`，把更新後的 `site/` 內容與 `feeds/` commit + push。
   網站和 RSS 訂閱者就會自動看到新集。

## 注意

- repo 是 public = 任何人都能收聽、下載、訂閱，這是刻意的（讓大家去聽）。
  若之後想改私人，GitHub Pages 與 Release 附件就無法公開存取，網站會失效。
- 封面圖 `cover-frontier-ai.jpg` / `cover-taiwan-news.jpg` 已附在 site/ 裡，
  RSS 的 itunes:image 會指向它們；想換圖直接覆蓋同名檔案即可。
- 每天兩集約增加 19 MB 的 Release 附件，這不占 repo 空間，長期放著沒問題。
