import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "source"))
from check_sheet import warnings


def event(i, date, **more):
    return {"編號": i, "標題": "題" + i, "日期": date, **more}


class CheckSheet(unittest.TestCase):
    def test_two_turning_points_in_a_decade_are_both_named(self):
        got = warnings([event("a", "1990", 轉折點="是"), event("b", "1999-02", 轉折點="是"), event("c", "2000", 轉折點="是"), event("d", "1991", 轉折點="是", 顯示="否")], set())
        self.assertEqual(len(got), 1)
        for part in ("1990 年代", "2 件", "a「題a」", "b「題b」"):
            self.assertIn(part, got[0])
        self.assertNotIn("題d", got[0])

    def test_pictures(self):
        self.assertEqual(warnings([event("a", "1990", 圖片="a.jpg", 圖片替代文字="x")], {"a.jpg"}), [])
        self.assertIn("images", warnings([event("a", "1990", 圖片="A.jpg", 圖片替代文字="x")], {"a.jpg"})[0])
        self.assertIn("檔名", warnings([event("a", "1990", 圖片="https://x/a.jpg", 圖片替代文字="x")], set())[0])
        self.assertIn("替代文字", warnings([event("a", "1990", 圖片="a.jpg")], {"a.jpg"})[0])


if __name__ == "__main__":
    unittest.main()
