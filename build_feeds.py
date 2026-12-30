#!/usr/bin/env python3
"""依 config.js + episodes.json 重新產生 RSS feeds 與 episodes.js。
用法：在本資料夾執行  python3 build_feeds.py
改了 GitHub 帳號/repo/tag 或新增集數後都要重跑一次。"""
import json, re, pathlib, datetime
from xml.sax.saxutils import escape

ROOT = pathlib.Path(__file__).resolve().parent
cfg_text = (ROOT/"config.js").read_text(encoding="utf-8")
def cfg(key):
    m = re.search(rf'{key}:\s*"([^"]+)"', cfg_text)
    if not m: raise SystemExit(f"config.js 找不到 {key}")
    return m.group(1)
OWNER, REPO, TAG = cfg("OWNER"), cfg("REPO"), cfg("RELEASE_TAG")
eps = json.loads((ROOT/"episodes.json").read_text(encoding="utf-8"))
SITE = f"https://{OWNER}.github.io/{REPO}"
def audio_url(ep):
    tag = ep.get("release_tag", TAG)
    return f"https://github.com/{OWNER}/{REPO}/releases/download/{tag}/{ep['filename']}"
def dur(s):
    s=int(s); return f"{s//3600:02d}:{s%3600//60:02d}:{s%60:02d}"

SERIES = {
 "frontier-ai": ("前沿 AI 每日", "每天一集最前沿的 AI 能力深挖：機制、證據、失敗模式與未解問題。主持：Muse 與林衡。",
                 "Technology", "cover-frontier-ai.jpg"),
 "taiwan-news": ("台灣大事對話", "每天用有趣的反覆對話，彙整台灣發生的大事。主持：Muse 與林衡。",
                 "News", "cover-taiwan-news.jpg"),
}
for series,(title,desc,cat,cover) in SERIES.items():
    items=[]
    for ep in [e for e in eps if e["series"]==series]:
        d = datetime.datetime.strptime(ep["date"],"%Y-%m-%d").replace(hour=1,tzinfo=datetime.timezone.utc)
        pub = d.strftime("%a, %d %b %Y %H:%M:%S +0000")  # 台灣時間 09:00
        url = audio_url(ep)
        guide = ep.get("summary","").strip() or desc
        if ep.get("summary_source") == "title-guide":
            guide = "收聽導引（依標題整理，非音檔逐字摘要）："+guide
        questions = ep.get("questions", [])
        if questions:
            guide += "\n\n收聽時可思考：\n" + "\n".join("・"+q for q in questions)
        items.append(f"""    <item>
      <title>{escape(ep['title'])}</title>
      <description>{escape(guide)}</description>
      <link>{SITE}/#episode={escape(ep["filename"].removesuffix(".mp3"))}</link>
      <pubDate>{pub}</pubDate>
      <guid isPermaLink="false">{escape(url)}</guid>
      <enclosure url="{escape(url)}" length="{ep['size_bytes']}" type="audio/mpeg"/>
      <itunes:duration>{dur(ep['duration_sec'])}</itunes:duration>
      <itunes:explicit>false</itunes:explicit>
    </item>""")
    feed_url = f"{SITE}/feeds/{series}.xml"
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>{escape(title)}</title>
    <link>{SITE}/</link>
    <atom:link href="{feed_url}" rel="self" type="application/rss+xml"/>
    <description>{escape(desc)}</description>
    <language>zh-tw</language>
    <itunes:author>Muse 與林衡</itunes:author>
    <itunes:summary>{escape(desc)}</itunes:summary>
    <itunes:explicit>false</itunes:explicit>
    <itunes:image href="{SITE}/{cover}"/>
    <image><url>{SITE}/{cover}</url><title>{escape(title)}</title><link>{SITE}/</link></image>
    <itunes:category text="{cat}"/>
{chr(10).join(items)}
  </channel>
</rss>
"""
    for dest in [ROOT/"feeds"/f"{series}.xml"]:
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_text(xml,encoding="utf-8")
    print(f"{series}: {len(items)} 集 -> feeds/{series}.xml")

# episodes.js：讓網站不用 fetch 也能直接開（file:// 也可預覽）
data = [{**e, "audio_url": audio_url(e)} for e in eps]
(ROOT/"episodes.js").write_text(
    "// 由 build_feeds.py 自動產生，請勿手改；改 episodes.json 後重跑。\n"
    "const EPISODES = " + json.dumps(data,ensure_ascii=False,indent=2) + ";\n", encoding="utf-8")
print("episodes.js 已更新")
if "YOUR_" in OWNER+REPO:
    print("⚠ config.js 仍是佔位符（YOUR_GITHUB_USERNAME / YOUR_REPO），換成真實值後請重跑。")
