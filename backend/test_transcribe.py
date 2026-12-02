import unittest
from types import SimpleNamespace

from backend.transcribe import (
    correct_timed_words, paraformer_sentences, timed_words, transcription_terms,
    trim_overlap, trim_paraformer_overlap,
)


class CorrectionTimingTests(unittest.TestCase):
    def align(self, parts, rules, offset=0):
        text = "".join(parts)
        words = [
            SimpleNamespace(word=part, start=index * 2, end=index * 2 + 1)
            for index, part in enumerate(parts)
        ]
        aligned = timed_words(words, offset, offset, offset + len(parts) * 2, text, str)
        _, pattern, replacements = transcription_terms({
            "terms": [{"from": before, "to": after} for before, after in rules]
        })
        return correct_timed_words(text, aligned, pattern, replacements)

    def test_preserves_unaffected_model_times(self):
        text, words = self.align(["欢迎", "使用", "套瑞"], [("套瑞", "Tauri")])
        self.assertEqual(text, "欢迎使用Tauri")
        self.assertEqual(words, [
            {"text": "欢迎", "startSec": 0, "endSec": 1},
            {"text": "使用", "startSec": 2, "endSec": 3},
            {"text": "Tauri", "startSec": 4, "endSec": 5, "estimated": True},
        ])

    def test_partial_and_multi_word_replacements_keep_absolute_times(self):
        text, words = self.align(["甲套", "瑞乙", "尾"], [("套瑞", "Tauri"), ("尾", "终")], offset=10)
        self.assertEqual(text, "甲Tauri乙终")
        self.assertEqual([(word["startSec"], word["endSec"]) for word in words],
                         [(10, 10.5), (10.5, 12.5), (12.5, 13), (14, 15)])
        self.assertTrue(all(word["estimated"] for word in words))

    def test_replacements_work_without_model_timing(self):
        _, pattern, replacements = transcription_terms({"terms": [{"from": "套瑞", "to": "Tauri"}]})
        self.assertEqual(correct_timed_words("套瑞", [], pattern, replacements), ("Tauri", []))

    def test_rules_without_a_match_do_not_change_word_alignment(self):
        text, words = self.align(["欢迎", "使用"], [("套瑞", "Tauri")])
        self.assertEqual(text, "欢迎使用")
        self.assertEqual(words, [
            {"text": "欢迎", "startSec": 0, "endSec": 1},
            {"text": "使用", "startSec": 2, "endSec": 3},
        ])

    def test_resume_matches_corrected_checkpoint_text(self):
        _, pattern, replacements = transcription_terms({"terms": [{"from": "套瑞", "to": "Tauri"}]})
        words = [
            SimpleNamespace(word="套", start=0, end=0.2),
            SimpleNamespace(word="瑞", start=0.2, end=0.8),
            SimpleNamespace(word="测试", start=0.8, end=1.4),
        ]
        segment = SimpleNamespace(start=0, end=1.4, text="套瑞测试", words=words)

        def correct(text):
            return correct_timed_words(text, [], pattern, replacements)[0]

        self.assertEqual(trim_overlap(segment, 10, 10.4, "欢迎使用Tauri", correct),
                         (10.8, 11.4, "测试", words[2:]))

    def test_paraformer_legacy_checkpoint_drops_committed_words_and_clips_the_seam(self):
        words = [
            {"text": "已保存", "startSec": 8.9, "endSec": 10.1},
            {"text": " 继续", "startSec": 9.9, "endSec": 10.5},
            {"text": "测试", "startSec": 10.5, "endSec": 11},
        ]
        text, remaining = trim_paraformer_overlap(words, 10)
        self.assertEqual(text, "继续测试")
        self.assertEqual(remaining, [
            {"text": "继续", "startSec": 10, "endSec": 10.5},
            words[2],
        ])
        self.assertEqual(trim_paraformer_overlap(words, 11), ("", []))
        self.assertEqual(words[1]["text"], " 继续")

    def test_paraformer_punctuation_splits_at_sentence_end_with_original_word_times(self):
        words = [
            {"text": char, "startSec": index, "endSec": index + 1}
            for index, char in enumerate("你好吗我很好")
        ]
        rows = paraformer_sentences("你好吗我很好", words, 0, 6,
                                    lambda _: {3: "？", 6: "。"}, True)
        self.assertEqual([(row["start"], row["end"], row["text"]) for row in rows],
                         [(0, 3, "你好吗？"), (3, 6, "我很好。")])
        for row, mark in zip(rows, "？。"):
            self.assertEqual(row["words"][-1], {"text": mark, "startSec": row["end"], "endSec": row["end"]})
        self.assertEqual(rows[0]["words"][:-1] + rows[1]["words"][:-1], words)

    def test_paraformer_punctuation_preserves_corrected_terms_and_existing_marks(self):
        words = [
            {"text": "试", "startSec": 0, "endSec": 1},
            {"text": "Tauri", "startSec": 1, "endSec": 2, "estimated": True},
            {"text": "，", "startSec": 2, "endSec": 2},
            {"text": "好", "startSec": 2, "endSec": 3},
        ]
        rows = paraformer_sentences("试Tauri，好", words, 0, 3,
                                    lambda _: {1: "、", 3: "。", 6: "，"}, False)
        self.assertEqual(rows[0]["text"], "试、Tauri，好")
        self.assertEqual(rows[0]["words"][2], words[1])

    def test_ascii_case_correction_keeps_other_unicode_text(self):
        text, words = self.align(["WHISPER", " ı", " 测试"], [("whisper", "Whisper"), ("I", "i"), ("测试", "验证")])
        self.assertEqual(text, "Whisper ı 验证")
        self.assertEqual("".join(word["text"] for word in words), text)

    def test_packaged_pinyin_data_has_common_homophones(self):
        from backend.transcribe import _load_pinyin_map

        pinyin = _load_pinyin_map()
        self.assertIn("tao", pinyin["涛"])
        self.assertIn("tao", pinyin["套"])

    def test_paraformer_punctuation_dirs_include_windows_runtime_locations(self):
        from pathlib import Path
        import sys
        import transcribe

        dirs = transcribe.paraformer_punctuation_dirs(Path("C:/app/models/paraformer-zh-int8"))
        worker_dir = Path(transcribe.__file__).resolve().parent
        self.assertIn(Path(sys.executable).resolve().parent, dirs)
        self.assertIn(worker_dir.parent / "runtime", dirs)
        self.assertIn(Path("C:/app/models"), dirs)
