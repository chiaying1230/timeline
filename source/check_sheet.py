"""Look through the sheet while building and say, in plain words, what will not show as intended."""
import re
from collections import defaultdict

YES = re.compile(r"^(是|yes|y|true|1|v|✓|✔)$", re.I)
NO = re.compile(r"^(否|不|no|n|false|0|隱藏)$", re.I)
FILE = re.compile(r'^[^\\/:*?"<>|#%]+\.(jpe?g|png|webp|gif)$', re.I)


def name(event):
    return f"{event.get('編號', '')}「{event.get('標題', '')}」（{event.get('日期', '')}）"


def old_words(news, events):
    """Everything shown in the serif face: words of the clippings, and quotations in events about clippings and laws."""
    quotes = [q for e in events if e.get("類型") in ("剪報", "法規與鑑定") for k in ("完整說明", "備註", "易讀介紹", "發生了什麼") for q in re.findall("「[^「」]*」", e.get(k, ""))]
    return "".join(w for n in news for w in n["w"] + n["wg"]) + "".join(quotes)


def warnings(events, image_names):
    out, turning = [], defaultdict(list)
    for event in events:
        if NO.match(event.get("顯示", "")):
            continue
        if YES.match(event.get("轉折點", "")) and re.match(r"\d{4}", event.get("日期", "")):
            turning[event["日期"][:3] + "0"].append(event)
        picture = re.sub(r"^images/", "", event.get("圖片", ""))
        if picture:
            if not FILE.match(picture):
                out.append(f"{name(event)}的「圖片」要填檔名，不是「{picture}」。這張圖不會顯示。")
            elif picture not in image_names:
                out.append(f"{name(event)}的圖片 {picture} 不在 images 資料夾裡（大小寫也要一樣）。這張圖不會顯示。")
            if not event.get("圖片替代文字"):
                out.append(f"{name(event)}有圖片，但是沒有填「圖片替代文字」。")
    for decade, found in sorted(turning.items()):
        if len(found) > 1:
            out.append(f"{decade} 年代填了 {len(found)} 件轉折點，只有第一件會變成大卡片：" + "".join(f"\n    {i}. {name(e)}" for i, e in enumerate(found, 1)))
    return out


def media_warnings(media, files):
    """files: the paths of everything in images/ and media/."""
    out = []
    for row in media:
        if NO.match(row.get("顯示", "")):
            continue
        who, kind = f"附件 {row.get('編號', '')}「{row.get('標題', '')}」", row.get("種類", "")
        if kind in ("照片", "圖片", "剪報") and not row.get("替代文字"):
            out.append(f"{who}沒有填「替代文字」。")
        if kind in ("錄音", "影片") and not re.search(r"^\[?\d{1,3}:\d{2}", row.get("逐字稿", ""), re.M):
            out.append(f"{who}沒有附時間的逐字稿，所以沒有字幕，也不能點句子跳播。")
        if kind in ("錄音", "影片") and not row.get("長度"):
            out.append(f"{who}沒有填「長度」，例如 1:05。")
        for column in ("連結", "縮圖", "手語影片"):
            path = row.get(column, "")
            if re.match(r"(images|media)/", path) and path not in files:
                out.append(f"{who}的「{column}」{path} 不在網站的資料夾裡（大小寫也要一樣）。")
    return out


def report(here, config, snapshot, news):
    """Check the live sheet, because that is what visitors see; without a connection, the built-in copy."""
    from sync_sheet import fetch
    try:
        events, origin = fetch(config["sheetId"], config.get("eventsSheet", "事件"), ["編號", "日期", "標題"], timeout=10), "Google 試算表"
    except (Exception, SystemExit):
        events, origin = snapshot["events"], "內建備份（現在連不上試算表）"
    folder = here.parent / "images"
    found = warnings(events, {p.name for p in folder.iterdir()} if folder.is_dir() else set())
    try:
        media = fetch(config["sheetId"], config.get("mediaSheet", "附件"), ["事件編號", "種類"], timeout=10)
    except (Exception, SystemExit):
        media = snapshot["media"]
    found += media_warnings(media, {p.relative_to(here.parent).as_posix() for d in ("images", "media") for p in (here.parent / d).rglob("*") if p.is_file()})
    have = set((here / "fonts/noto-serif-words.txt").read_text(encoding="utf-8"))
    missing = "".join(sorted(set(old_words(news, events)) - have - set("/ ")))
    if missing:
        found.append(f"明體字體檔缺這些字：{missing}。網站會先用後備字體顯示；要補字，請執行 source/make_serif.py。")
    print(f"檢查{origin}：" + (f"有 {len(found)} 個警告" if found else "沒有警告"))
    for line in found:
        print("  ⚠ " + line)
