"""Make source/fonts/noto-serif-titles.woff2 (900) and noto-serif-words.woff2 (700): Noto Serif TC with only the characters in use.

Needed again only when the build warns about missing characters.
Font: https://github.com/google/fonts/tree/main/ofl/notoseriftc (SIL OFL). Tools: pip install fonttools brotli
    python3 source/make_serif.py "NotoSerifTC[wght].ttf"
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from check_sheet import old_words

# Everything set in the heavy serif: the site's name, the large titles, 年代, the words on the cover and the stamps.
TITLES = "年智能障礙歷史年表智能障礙者在臺灣的歷史更多資料年代「白痴」「低能」「智能不足」「智障」「智能障礙」法報研評數話"

if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    news = json.loads((here / "data.json").read_text(encoding="utf-8"))["news"]
    events = json.loads((here / "sheet-snapshot.json").read_text(encoding="utf-8"))["events"]
    old = "「」『』、，。／（） " + old_words(news, events) + "".join(w for w in ("白痴", "低能", "智能不足", "智障", "智能障礙"))
    for name, weight, text in (("titles", 900, TITLES), ("words", 700, old)):
        text = "".join(sorted(set(text)))
        with tempfile.TemporaryDirectory() as tmp:
            cut = Path(tmp) / "cut.ttf"
            subprocess.run(["fonttools", "varLib.instancer", "-q", sys.argv[1], f"wght={weight}", "-o", cut], check=True)
            subprocess.run(["pyftsubset", cut, "--text=" + text, "--flavor=woff2", "--layout-features=", f"--output-file={here / f'fonts/noto-serif-{name}.woff2'}"], check=True)
        (here / f"fonts/noto-serif-{name}.txt").write_text(text + "\n", encoding="utf-8")
        print(name, weight, len(text), "characters")
