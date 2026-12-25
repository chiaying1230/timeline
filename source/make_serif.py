"""Make source/fonts/noto-serif-words.woff2: Noto Serif TC with only the characters of words quoted from the time.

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

if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    news = json.loads((here / "data.json").read_text(encoding="utf-8"))["news"]
    events = json.loads((here / "sheet-snapshot.json").read_text(encoding="utf-8"))["events"]
    text = "".join(sorted(set("「」『』、，。／（） " + old_words(news, events))))
    with tempfile.TemporaryDirectory() as tmp:
        semibold = Path(tmp) / "semibold.ttf"
        subprocess.run(["fonttools", "varLib.instancer", "-q", sys.argv[1], "wght=600", "-o", semibold], check=True)
        subprocess.run(["pyftsubset", semibold, "--text=" + text, "--flavor=woff2", "--layout-features=", f"--output-file={here / 'fonts/noto-serif-words.woff2'}"], check=True)
    (here / "fonts/noto-serif-words.txt").write_text(text + "\n", encoding="utf-8")
    print(len(text), "characters")
