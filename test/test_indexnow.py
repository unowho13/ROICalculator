import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import indexnow

OLD = """<urlset><url><loc>https://applied-ai-center.com/</loc><lastmod>2026-12-01</lastmod></url>
<url><loc>https://applied-ai-center.com/insights/a/</loc><lastmod>2026-12-05</lastmod></url></urlset>"""
NEW = """<urlset><url><loc>https://applied-ai-center.com/</loc><lastmod>2026-12-01</lastmod></url>
<url><loc>https://applied-ai-center.com/insights/a/</loc><lastmod>2026-12-08</lastmod></url>
<url><loc>https://applied-ai-center.com/insights/b/</loc><lastmod>2026-12-08</lastmod></url></urlset>"""


class IndexNowTest(unittest.TestCase):
    def test_only_new_or_changed(self):
        self.assertEqual(indexnow.changed(indexnow.parse(NEW), indexnow.parse(OLD)),
                         ["https://applied-ai-center.com/insights/a/", "https://applied-ai-center.com/insights/b/"])

    def test_nothing_changed(self):
        self.assertEqual(indexnow.changed(indexnow.parse(OLD), indexnow.parse(OLD)), [])

    def test_key_file_is_served(self):
        root = os.path.join(os.path.dirname(__file__), "..")
        path = os.path.join(root, "site", indexnow.KEY + ".txt")
        self.assertEqual(open(path).read().strip(), indexnow.KEY)


if __name__ == "__main__":
    unittest.main()
