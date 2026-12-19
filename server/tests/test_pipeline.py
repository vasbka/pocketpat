"""Offline tests for the cut + art steps (no Tripo, no Gemini). Run: python -m unittest discover server/tests"""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
os.environ.pop('GEMINI_API_KEY', None)
import pipeline as P  # noqa: E402

SHEET = os.path.join(os.path.dirname(__file__), 'sheet_maine_coon.webp')


class CutAndArt(unittest.TestCase):
    def test_sheet_becomes_art(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(f'{d}/w')
            poses, problems, meta = P.cut(SHEET, f'{d}/w')
            self.assertEqual(problems, [])
            self.assertEqual(sorted(poses), sorted(P.POSES))
            art, blink_err = P.build_art(poses, f'{d}/art', meta['faces'])
            self.assertIsNone(blink_err)
            self.assertEqual(set(art['poses']), {'q34', 'front', 'side', 'sleep', 'play'})
            q = art['poses']['q34']
            # Same pixel units as the Bichon rig: about 820 px from head to feet.
            self.assertAlmostEqual(q['ground'] - q['headTop'], P.Q34_HEIGHT, delta=40)
            self.assertIn('blink', q)
            self.assertEqual([l['name'] for l in art['poses']['side']['layers']], ['tail', 'body'])
            for p in art['poses'].values():
                for l in p['layers']:
                    self.assertTrue(os.path.exists(f"{d}/art/{l['src']}"))
            with open(f'{d}/art/art.json') as f:
                self.assertEqual(json.load(f), art)


if __name__ == '__main__':
    unittest.main()
