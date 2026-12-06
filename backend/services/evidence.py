import re
from bisect import bisect_right
from collections.abc import Callable
from itertools import accumulate

_BOUNDARY = re.compile(
    r"(?:(?<=[.!?…])|(?<=[.!?…][\"”»)]))\s+(?=(?:[^\w\s]+\s*)?[A-ZĄĆĘŁŃÓŚŹŻ0-9])|\n\s*\n"
)
_ABBREVIATIONS = {
    "al", "dr", "godz", "im", "inż", "m.in", "mgr", "nr", "np", "ok", "prof", "św", "tj", "tys",
    "tzn", "tzw", "ul", "wg",
}  # fmt: skip


def _is_abbreviation(text: str) -> bool:
    words = text.split()
    if not words or not words[-1].endswith("."):
        return False
    word = words[-1].rstrip(".").lstrip('"„«(')
    return (
        word.casefold() in _ABBREVIATIONS
        or (len(word) == 1 and word.isupper())
        or (word.isdigit() and len(word) <= 2)
    )


_SENTENCE_ENDS = '.!?…"”»)'
_LONGEST = 240
_SHORTEST = 60
_SOFT_BREAKS = [re.compile(r"(?<=[;:])\s+"), re.compile(r"(?<=,)\s+"), re.compile(r"\s+")]


def _shortened(content: str, s: int, e: int) -> list[tuple[int, int]]:
    pieces = []
    while e - s > _LONGEST:
        cut = None
        for brk in _SOFT_BREAKS:
            found = list(brk.finditer(content, s + _SHORTEST, s + _LONGEST))
            if found:
                cut = found[-1]
                break
        if cut is None:
            break
        pieces.append((s, cut.start()))
        s = cut.end()
    return [*pieces, (s, e)]


def split_sentences(content: str) -> list[tuple[int, int]]:
    spans: list[tuple[int, int]] = []
    start = 0
    for m in _BOUNDARY.finditer(content):
        if m.group().count("\n") < 2 and _is_abbreviation(content[start : m.start()]):
            continue
        spans.append((start, m.start()))
        start = m.end()
    spans.append((start, len(content)))

    trimmed = []
    for s, e in spans:
        piece = content[s:e]
        if piece.strip():
            lead, trail = len(piece) - len(piece.lstrip()), len(piece) - len(piece.rstrip())
            trimmed.extend(_shortened(content, s + lead, e - trail))
    return trimmed


def numbered(content: str, sentences: list[tuple[int, int]]) -> str:
    return "\n".join(f"[S{i}] {content[s:e]}" for i, (s, e) in enumerate(sentences, 1))


def utf16(content: str) -> Callable[[int], int]:
    units = list(accumulate((2 if ord(c) > 0xFFFF else 1 for c in content), initial=0))
    return units.__getitem__


def to_spans(ids: list[str], content: str, sentences: list[tuple[int, int]]) -> list[str]:
    to16 = utf16(content)
    spans = []
    for sid in ids:
        digits = sid.strip().lstrip("[Ss").rstrip("]")
        if digits.isdigit() and 1 <= int(digits) <= len(sentences):
            s, e = sentences[int(digits) - 1]
            spans.append(f"{to16(s)}:{to16(e)}")
    return list(dict.fromkeys(spans))


class Sentences:
    def __init__(self, content: str):
        self.spans = split_sentences(content)
        self.to16 = utf16(content)
        self.units = [(self.to16(s), self.to16(e)) for s, e in self.spans]
        self._starts = [s for s, _ in self.spans]
        self.continued = {
            i
            for i in range(1, len(self.spans))
            if content[self.spans[i - 1][1] - 1] not in _SENTENCE_ENDS
            and "\n" not in content[self.spans[i - 1][1] : self.spans[i][0]]
        }

    def at(self, index: int) -> int | None:
        i = bisect_right(self._starts, index) - 1
        return i if i >= 0 and index < self.spans[i][1] else None

    def within(self, span: list[int] | tuple[int, int]) -> list[int]:
        a, b = span
        inside = [i for i, (s, e) in enumerate(self.units) if a <= s and e <= b]
        return inside or [i for i, (s, e) in enumerate(self.units) if s < b and a < e]
