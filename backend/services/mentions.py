import re
import unicodedata
from collections.abc import Mapping, Sequence
from typing import Any

from services.evidence import Sentences

_LETTERS = r"[^\W\d_]"
_SUFFIX = rf"(?:['’]{_LETTERS}+)?"
_SURNAME_MIN = 4

_FOLD = {i: unicodedata.normalize("NFD", chr(i))[0] for i in range(0xC0, 0x250)}
_FOLD = {i: c for i, c in _FOLD.items() if c.isascii() and c != chr(i)}
_FOLD.update({ord("ł"): "l", ord("Ł"): "L", ord("ø"): "o", ord("Ø"): "O", ord("đ"): "d"})


def fold(text: str) -> str:
    return text.translate(_FOLD)


def _is_acronym(word: str) -> bool:
    return sum(c.isupper() for c in word) >= 2 and (len(word) <= 5 or not word.isupper())


class _Capitalised(str):
    pass


def _word(word: str, capital: bool = False) -> str:
    if _is_acronym(word):
        return rf"(?-i:{re.escape(word)}(?:[-'’][a-z]{{1,4}})?)(?![^\W_])"
    head = rf"(?-i:{re.escape(word[:1])})" if capital else re.escape(word[:1])
    if not word.isalpha() or len(word) <= 3:
        return rf"{head}{re.escape(word[1:])}{_SUFFIX}(?![^\W_])"
    stem = word[: -2 if len(word) >= 6 else -1]
    return rf"{head}{re.escape(stem[1:])}{_LETTERS}*{_SUFFIX}"


def _name(name: str) -> str:
    capital = isinstance(name, _Capitalised)
    parts = re.split(r"(\s*[-–]\s*|\s+)", fold(name.strip()))
    return "".join(
        (r"\s*[-–]\s*" if part.strip() else r"\s+") if i % 2 else _word(part, capital)
        for i, part in enumerate(parts)
    )


def acronym(name: str) -> str | None:
    words = re.findall(r"[^\W\d_]+", name)
    if any(_is_acronym(w) for w in words):
        return None
    initials = [w[0] for w in words if w[0].isupper() or len(w) == 1]
    if sum(c.isupper() for c in initials) < 2:
        return None
    return "".join(initials)


_GENERIC_HEADS = {
    "agencja", "akademia", "bank", "centrum", "fundacja", "grupa", "instytut", "klub",
    "komisja", "ministerstwo", "partia", "rada", "sad", "spolka", "stowarzyszenie", "szpital",
    "uniwersytet", "urzad", "zwiazek",
}  # fmt: skip
_ADJECTIVE = re.compile(r"(?:[sc]ki|dzki|[sc]ka|skie|ow[yae]|n[ye])$")


def _short_name(name: str) -> _Capitalised | None:
    words = name.split()
    head = words[0] if len(words) > 1 else ""
    if len(head) < 4 or not head.isalpha() or not head[0].isupper():
        return None
    if fold(head).casefold() in _GENERIC_HEADS or _ADJECTIVE.search(head.casefold()):
        return None
    return _Capitalised(head)


def names_of(entity: Mapping[str, Any]) -> list[str]:
    names = [entity["name"], *(entity.get("aliases") or [])]
    words = entity["name"].split()
    if entity.get("type") == "OSOBA":
        if len(words) > 1 and len(words[-1]) >= _SURNAME_MIN:
            names += [words[-1], f"{words[0][0]}. {words[-1]}"]
    else:
        if entity.get("type") == "ORGANIZACJA" and (head := _short_name(entity["name"])):
            names.append(head)
        if short := acronym(entity["name"]):
            names.append(short)
    return [n for n in dict.fromkeys(names) if n.strip()]


def _unambiguous(entities: list[dict]) -> list[list[str]]:
    groups = [names_of(e) for e in entities]
    owners: dict[str, int] = {}
    for names in groups:
        for n in {fold(n).casefold() for n in names}:
            owners[n] = owners.get(n, 0) + 1
    return [
        [n for n in names if n == e["name"] or owners[fold(n).casefold()] == 1]
        for e, names in zip(entities, groups, strict=True)
    ]


_PLACE_PREPOSITIONS = r"(?:w|we|na|nad|pod|przy|z|ze|do|kolo|obok)\s+"


def _places_within(
    folded: str, hits: list[tuple[int, int, int]], named: list, alternatives: str
) -> list[tuple[int, int, int]]:
    pattern = re.compile(rf"(?<![^\W_]){_PLACE_PREPOSITIONS}(?:{alternatives})", re.IGNORECASE)
    found = []
    for start, end, outer in hits:
        for m in pattern.finditer(folded, start, end):
            inner = named[m.lastindex - 1][1]
            if inner != outer:
                found.append((m.start(m.lastindex), m.end(), inner))
    return found


def find_names(content: str, groups: Sequence[Sequence[str]]) -> list[tuple[int, int, int]]:
    named = sorted(
        ((name, g) for g, names in enumerate(groups) for name in names if name.strip()),
        key=lambda pair: -len(pair[0]),
    )
    if not named:
        return []
    folded = fold(content)
    alternatives = "|".join(f"({_name(name)})" for name, _ in named)
    pattern = re.compile(rf"(?<![^\W_])(?:{alternatives})", re.IGNORECASE)
    hits = [(m.start(), m.end(), named[m.lastindex - 1][1]) for m in pattern.finditer(folded)]
    return sorted(hits + _places_within(folded, hits, named, alternatives))


def _named(text: Sentences, content: str, groups: Sequence[Sequence[str]]):
    marks: list[list[list[int]]] = [[] for _ in groups]
    named: list[set[int]] = [set() for _ in groups]
    for s, e, g in find_names(content, groups):
        marks[g].append([text.to16(s), text.to16(e)])
        if (i := text.at(s)) is not None:
            named[g].add(i)
    return marks, named


def mentioning(content: str, *groups: Sequence[str], limit: int = 2) -> list[str]:
    text = Sentences(content)
    _, named = _named(text, content, groups)
    found = sorted(set.intersection(*named))[:limit] if named else []
    return [f"{text.units[i][0]}:{text.units[i][1]}" for i in found]


def _vouched(text: Sentences, cited: set[int], named: set[int]) -> set[int]:
    if not named:
        return cited
    return {i for i in cited if i in named or (i - 1 in named and i not in text.continued)}


def _cited(text: Sentences, spans: list) -> set[int]:
    return {i for span in spans for i in text.within(span)}


def with_mentions(
    content: str, entities: list[dict], relationships: list[dict] = ()
) -> tuple[list[dict], list[dict]]:
    text = Sentences(content)
    marks, named = _named(text, content, _unambiguous(entities))
    by_name = {e["name"]: named[g] for g, e in enumerate(entities)}

    def units(found: set[int]) -> list[list[int]]:
        return [list(text.units[i]) for i in sorted(found)]

    cited_entities = []
    for g, e in enumerate(entities):
        vouched = _vouched(text, _cited(text, e.get("spans", [])), named[g])
        cited_entities.append(
            {
                **e,
                "marks": marks[g],
                "spans": units(vouched | named[g]),
                "inferred": units(vouched - named[g]),
            }
        )
    cited_relationships = []
    for r in relationships:
        cited = _cited(text, r["spans"])
        ends = by_name.get(r["source"], set()) | by_name.get(r["target"], set())
        cited_relationships.append({**r, "spans": units(cited & ends or cited)})
    return cited_entities, cited_relationships
