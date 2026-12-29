"""Build the easy timeline (index.html) and the detailed reader (more.html). Events come from the Google Sheet at runtime, with a built-in snapshot as fallback."""
from pathlib import Path
import base64
import hashlib
import json
import re
import shutil
from collections import Counter
from html import escape

from check_sheet import report


def seed_apps_script(here, snapshot):
    """Keep the starter events inside sheet/Code.gs identical to the built-in snapshot."""
    target = here.parent / "sheet" / "Code.gs"
    if not target.is_file():
        return
    code = target.read_text(encoding="utf-8")
    start, end = "/*SEED_START*/", "/*SEED_END*/"
    assert start in code and end in code, "Seed markers missing in sheet/Code.gs"
    seeded = code[: code.index(start) + len(start)] + json.dumps(snapshot["events"], ensure_ascii=False) + code[code.index(end):]
    if seeded != code:
        target.write_text(seeded, encoding="utf-8", newline="\n")


def starter(news_count):
    """Load the sheet, then start the page. Unexpected content falls back to the snapshot."""
    return """Waiting.begin(() => boot(SheetData.last(SITE_CONFIG, SHEET_SNAPSHOT, %s), true));
SheetData.load(SITE_CONFIG, SHEET_SNAPSHOT, %s).then(async data => {
  const y = await Waiting.end();
  try { boot(data); if (y) scrollTo(0, y); document.documentElement.classList.remove('sheet-loading'); }
  catch (error) {
    // Unexpected sheet content must never leave visitors with a blank page.
    if (data.origin !== 'snapshot' && SheetData.distrust()) location.reload();
    else { document.documentElement.classList.remove('sheet-loading'); throw error; }
  }
});
""" % (news_count, news_count)


def with_fonts(css, here, out):
    """Put the small file of digits inside the stylesheet; the serif stays in files, so it never delays the text."""
    folder = out / "fonts"
    folder.mkdir(exist_ok=True)
    for old in folder.glob("noto-serif-*.woff2"):
        old.unlink()
    for serif in sorted((here / "fonts").glob("noto-serif-*.woff2")):
        shutil.copyfile(serif, folder / serif.name)
        css = css.replace(f"url(fonts/{serif.name})", f"url(fonts/{serif.name}?v={hashlib.sha256(serif.read_bytes()).hexdigest()[:8]})")
    return re.sub(
        r"url\((fonts/[\w-]+\.woff2)\)",
        lambda m: "url(data:font/woff2;base64," + base64.b64encode((here / m[1]).read_bytes()).decode() + ")",
        css,
    )


def site_header(read, page):
    """The same header on both pages, except for what stands in the middle and where the skip link goes."""
    middle = {
        "home": '<div class="toggle" role="group" aria-labelledby="detailName"><span id="detailName">說明：</span><div id="details"><button type="button" data-detail="simple">簡單</button><button type="button" data-detail="full">完整</button></div></div>',
        "more": '<nav aria-label="網站"><a href="index.html">年表</a><a href="more.html" aria-current="page">更多資料</a></nav>',
    }[page]
    skip = {"home": '#list">跳到年表', "more": '#content">跳到主要內容'}[page]
    strip = '<div class="strip" id="strip"><nav id="decadeNav" aria-label="選擇年代"></nav></div>\n' if page == "more" else ""
    return read("shared/header.html").replace("{skip}", skip).replace("{middle}", middle).replace("{note}", "，圖片和聲音也是示意" if page == "home" else "") + strip


WAITING = '<p class="sr-only" id="waiting" role="status"></p>\n'


def wrap(header, body):
    """Everything that depends on the events sits in #page, so it can be drawn once as boxes and then replaced."""
    return header + WAITING + '<div id="page">\n' + body + "\n</div>\n"


def footer(config):
    """Under the timeline. The last column appears once "contact" in site-config.json is filled in."""
    contact = config.get("contact", "").strip()
    href = "mailto:" + contact if re.fullmatch(r"[^@\s:/?]+@[^@\s:/?]+", contact) else contact if re.match(r"https://\S+$", contact) else ""
    if not href:
        print("  ⚠ 頁尾的「發現錯誤請告訴我們」還沒有顯示：site-config.json 的 contact " + ("要填電子郵件或 https:// 開頭的網址。" if contact else "是空的。"))
    third = f'<section><h2>發現錯誤請告訴我們</h2><a href="{escape(href)}">{"寫電子郵件" if href.startswith("mailto:") else "告訴我們"}</a></section>' if href else ""
    return ('<footer class="foot"><section><h2>資料從哪裡來</h2><p>報紙剪報、法規、研究、評量工具和人數統計。每件事下面都寫了來源。</p>'
            '<a href="more.html#about">資料來源和製作方式</a><a href="more.html">更多資料（給老師和研究者）</a></section>'
            '<section><h2>無障礙說明</h2><p>可以只用鍵盤操作，可以把字放大，也可以聽。還沒有請智能障礙者和使用螢幕報讀軟體的人試用過。</p></section>'
            + third + "</footer>\n")


def write_css(out, read, here):
    """One stylesheet for both pages. The hash in the link makes browsers fetch a new version after an update."""
    css = with_fonts(read("shared/site.css") + read("src-easy/home.css"), here, out)
    (out / "site.css").write_text(css, encoding="utf-8", newline="\n")
    return '<link rel="stylesheet" href="site.css?v=' + hashlib.sha256(css.encode()).hexdigest()[:8] + '">'


COVER_WORDS = ["白痴／低能", "智能不足", "智障", "智能障礙"]


def cover(news):
    """For each decade: how many clippings there are, and how many of them use each of the four words."""
    out = {}
    for decade in sorted({n["d"][:3] + "0" for n in news}):
        clips = [n for n in news if n["d"][:3] == decade[:3]]
        out[decade] = {"total": len(clips), "counts": [sum(w in n["wg"] for n in clips) for w in COVER_WORDS]}
    return out


def build_easy(out, read, encode, config, snapshot, news, css):
    """The front page: the opening and the cover, then every event on one long timeline."""
    scripts = (
        read("src-reader/02-sheet.js")
        + "\nconst SITE_CONFIG = " + encode(config) + ";\nconst SHEET_SNAPSHOT = " + encode(snapshot) + ";\nconst SAMPLE_MEDIA = " + encode(json.loads(read("demo-media.json")) if config.get("sample") else []) + ";\nconst COVER = " + encode(cover(news)) + ";\n"
        + read("shared/menu.js")
        + read("shared/old-words.js")
        + read("src-easy/05-model.js")
        + "".join(read(f"src-easy/{name}.js") for name in ("10-voice", "12-cover", "15-media"))
        + read("shared/waiting.js") + "function boot(SHEET, preview){\n" + read("src-easy/20-app.js") + "\n}\n"
        + starter(str(len(news)))
    )
    assert "</script" not in scripts.lower()
    html = """<!doctype html>
<html lang="zh-Hant-TW" class="sheet-loading"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="智能障礙者在臺灣的歷史。從 1962 年到現在，照年份看，也可以聽。">
<title>智能障礙歷史年表</title>
<link rel="icon" href="icon.svg">
""" + css + '\n</head><body class="easy">\n'
    html += "<noscript><p>請開啟 JavaScript 才能看年表。</p></noscript>\n"
    years = sorted(int(e["日期"][:4]) for e in snapshot["events"])
    body = read("src-easy/body.html")
    for name, value in {"kicker": f"臺灣・{years[0]}–{years[-1]}・{len(years)} 件事", "lead": f"這裡有 {len(years)} 件事，從 {years[0]} 年到 {years[-1]} 年。", "first": str(years[0] // 10 * 10)}.items():
        body = body.replace("{" + name + "}", value)
    html += site_header(read, "home") + WAITING + body + footer(config) + "\n<script>\n" + scripts + "\n</script></body></html>\n"
    (out / "index.html").write_text(html, encoding="utf-8", newline="\n")


def build_reader(out):
    here = Path(__file__).resolve().parent
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    read = lambda p: (here / p).read_text(encoding="utf-8")
    encode = lambda value: json.dumps(value, ensure_ascii=False).replace("</", "<\\/")
    raw = json.loads(read("data.json"))
    snapshot = json.loads(read("sheet-snapshot.json"))
    assert snapshot["events"], "The built-in snapshot must contain events."
    config = json.loads(read("site-config.json"))
    seed_apps_script(here, snapshot)
    css = write_css(out, read, here)
    # Data and the sheet loader run first; everything that depends on events runs in boot(SHEET).
    scripts = (
        read("data.js").replace("/*__DATA__*/", encode(raw))
        + "\nconst PHOTOS = [], INTERVIEWS = [];\n"
        + read("src-reader/02-sheet.js")
        + "\nconst SITE_CONFIG = " + encode(config) + ";\nconst SHEET_SNAPSHOT = " + encode(snapshot) + ";\n"
        + read("shared/menu.js")
        + read("shared/old-words.js")
        + read("shared/waiting.js")
        + "function boot(SHEET, preview){\n"
        + read("events-base.js")
        + "\n"
        + read("src-reader/05-model.js")
        + read("src-reader/20-reader.js")
        + "\n}\n"
        + starter("NEWS.length")
    )
    assert "</script" not in scripts.lower()
    html = """<!doctype html>
<html lang="zh-Hant-TW" class="sheet-loading"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="智能障礙歷史精選事件，結合 738 篇剪報、研究與人數資料。選擇範圍後沿時間閱讀。">
<title>更多資料｜智能障礙歷史年表</title>
<link rel="icon" href="icon.svg">
""" + css + '\n</head><body class="detail">\n'
    html += '<noscript><p>請開啟 JavaScript 以使用篩選與年表。原始資料與整理方式也可在本網站的 README 閱讀。</p></noscript>\n'
    html += wrap(site_header(read, "more"), read("src-reader/body.html")) + "\n<script>\n" + scripts + "\n</script></body></html>\n"
    (out / "more.html").write_text(html, encoding="utf-8", newline="\n")
    build_easy(out, read, encode, config, snapshot, raw["news"], css)
    icon = here.parent / 'icon.svg'
    if icon.resolve() != (out / 'icon.svg').resolve():
        shutil.copyfile(icon, out / 'icon.svg')
    if out.resolve() == here.parent.resolve():
        report(here, config, snapshot, raw["news"])
    print(f"Reader: {len(snapshot['events'])} built-in events, {len(raw['news'])} clippings.")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(Path(__file__).resolve().parent.parent))
    build_reader(parser.parse_args().out)
