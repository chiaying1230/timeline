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
    """Put the two small font files inside the stylesheet; the serif stays a file, so it never delays the text."""
    serif = here / "fonts/noto-serif-words.woff2"
    (out / "fonts").mkdir(exist_ok=True)
    shutil.copyfile(serif, out / "fonts" / serif.name)
    css = css.replace(f"url(fonts/{serif.name})", f"url(fonts/{serif.name}?v={hashlib.sha256(serif.read_bytes()).hexdigest()[:8]})")
    return re.sub(
        r"url\((fonts/[\w-]+\.woff2)\)",
        lambda m: "url(data:font/woff2;base64," + base64.b64encode((here / m[1]).read_bytes()).decode() + ")",
        css,
    )


def site_header(read, page):
    """The same menu on both pages; only the current page differs."""
    here = ' aria-current="page"'
    return read("shared/header.html").replace("{home}", here if page == "home" else "").replace("{more}", here if page == "more" else "")


def wrap(header, body, foot=""):
    """Everything that depends on the events sits in #page, so it can be drawn once as boxes and then replaced."""
    return header + '<p class="sr-only" id="waiting" role="status"></p>\n<div id="page">\n' + body + "\n</div>\n" + foot


def footer(config):
    """One line under the timeline. The second link appears once "contact" in site-config.json is filled in."""
    contact = config.get("contact", "").strip()
    href = "mailto:" + contact if re.fullmatch(r"[^@\s:/?]+@[^@\s:/?]+", contact) else contact if re.match(r"https://\S+$", contact) else ""
    if not href:
        print("  ⚠ 頁尾的「發現錯誤請告訴我們」還沒有顯示：site-config.json 的 contact " + ("要填電子郵件或 https:// 開頭的網址。" if contact else "是空的。"))
    second = f'<a href="{escape(href)}">發現錯誤請告訴我們</a>' if href else ""
    return f'<footer class="foot"><a href="more.html#about">資料來源和製作方式</a>{second}</footer>\n'


def write_css(out, read, here):
    """One stylesheet for both pages. The hash in the link makes browsers fetch a new version after an update."""
    css = with_fonts(read("shared/site.css"), here, out)
    (out / "site.css").write_text(css, encoding="utf-8", newline="\n")
    return '<link rel="stylesheet" href="site.css?v=' + hashlib.sha256(css.encode()).hexdigest()[:8] + '">'


def press_words(news):
    """For each decade, what newspapers wrote most often; equal counts are all kept. few = under 30 clippings."""
    out = {}
    for decade in sorted({n["d"][:3] + "0" for n in news}):
        clips = [n for n in news if n["d"][:3] == decade[:3]]
        count = Counter(w for n in clips for w in n["wg"] if w != "其他用詞")
        if count:
            top = max(count.values())
            out[decade] = {"words": sorted(w for w in count if count[w] == top), "few": len(clips) < 30}
    return out


def build_easy(out, read, encode, config, snapshot, news, css):
    """The front page: a plain list of years, then one event per page."""
    scripts = (
        read("src-reader/02-sheet.js")
        + "\nconst SITE_CONFIG = " + encode(config) + ";\nconst SHEET_SNAPSHOT = " + encode(snapshot) + ";\nconst PRESS = " + encode(press_words(news)) + ";\n"
        + read("shared/menu.js")
        + read("shared/old-words.js")
        + read("src-easy/05-model.js")
        + read("shared/waiting.js") + "function boot(SHEET, preview){\n" + read("src-easy/20-app.js") + "\n}\n"
        + starter(str(len(news)))
    )
    assert "</script" not in scripts.lower()
    html = """<!doctype html>
<html lang="zh-Hant-TW" class="sheet-loading"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="智能障礙者在臺灣的歷史。照年份看，一次看一件事，也可以聽。">
<title>智能障礙歷史年表</title>
<link rel="icon" href="icon.svg">
""" + css + '\n</head><body class="easy at-home">\n'
    html += "<noscript><p>請開啟 JavaScript 才能看年表。</p></noscript>\n"
    html += wrap(site_header(read, "home"), read("src-easy/body.html"), footer(config)) + "\n<script>\n" + scripts + "\n</script></body></html>\n"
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
