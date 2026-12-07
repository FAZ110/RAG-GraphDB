from services.mentions import acronym, find_names, fold, mentioning, names_of, with_mentions


def _marked(text: str, entity: dict) -> list[str]:
    [found], _ = with_mentions(text, [entity])
    return [text[s:e] for s, e in found["marks"]]


def test_fold_keeps_length():
    assert fold("Łódź Martínez") == "Lodz Martinez"


def test_inflected_and_unaccented_forms_match():
    text = "Byliśmy w Łodzi. Gola strzelił Lautaro Martinez."
    assert _marked(text, {"name": "Łódź"}) == ["Łodzi"]
    assert _marked(text, {"name": "Lautaro Martínez"}) == ["Lautaro Martinez"]


def test_apostrophe_ending_matches():
    assert _marked("Po trafieniu Ousmane'a Dembele.", {"name": "Ousmane Dembele"}) == [
        "Ousmane'a Dembele"
    ]


def test_person_matches_by_surname_alone():
    person = {"name": "Ousmane Dembele", "type": "OSOBA"}
    assert names_of(person) == ["Ousmane Dembele", "Dembele", "O. Dembele"]
    assert _marked("Ousmane Dembele strzelił. Potem Dembele dobił.", person) == [
        "Ousmane Dembele",
        "Dembele",
    ]


def test_longest_name_wins_overlap():
    hits = find_names("Lech Poznań wygrał.", [["Lech"], ["Lech Poznań"]])
    assert [g for *_, g in hits] == [1]


def test_spans_join_cited_and_named_sentences():
    text = "Jan przyszedł. Pada deszcz. Jan wyszedł."
    [jan], _ = with_mentions(text, [{"name": "Jan", "spans": [[15, 27]]}])
    assert jan["spans"] == [[0, 14], [15, 27], [28, 40]]


def test_cited_sentence_far_from_any_name_is_dropped():
    text = "Jan przyszedł. Pada deszcz. Mokro. Jan wyszedł."
    [jan], _ = with_mentions(text, [{"name": "Jan", "spans": [[28, 34]]}])
    assert [text[a:b] for a, b in jan["spans"]] == ["Jan przyszedł.", "Jan wyszedł."]


def test_cited_sentence_after_a_name_is_inferred():
    text = "Jan przyszedł. On usiadł. Pada deszcz."
    [jan], _ = with_mentions(text, [{"name": "Jan", "spans": [[15, 25]]}])
    assert jan["spans"] == [[0, 14], [15, 25]]
    assert jan["inferred"] == [[15, 25]]


def test_entity_never_named_keeps_cited_sentences():
    text = "Mecz się zaczął. Padł gol."
    [match], _ = with_mentions(text, [{"name": "Mecz Lech – Pogoń", "spans": [[17, 26]]}])
    assert match["spans"] == [[17, 26]]


def test_relationship_narrowed_to_pieces_naming_its_ends():
    names = ", ".join(f"Zawodnik{i}" for i in range(40))
    text = f"Kartki: {names}, Vojtko (Lechia), Kowal."
    entities = [{"name": "Vojtko", "spans": []}, {"name": "Lechia", "spans": []}]
    edge = {"source": "Vojtko", "target": "Lechia", "spans": [[0, len(text)]]}
    _, [rel] = with_mentions(text, entities, [edge])
    assert all("Vojtko" in text[a:b] for a, b in rel["spans"])


def test_mentioning_needs_every_group_in_one_sentence():
    text = "Jan gra w Milanie. Ewa też. Jan i Ewa grają razem."
    assert mentioning(text, ["Jan"], ["Ewa"]) == ["28:50"]


def test_acronym_from_capitalised_words():
    assert acronym("Paris Saint-Germain") == "PSG"
    assert acronym("Prawo i Sprawiedliwość") == "PiS"
    assert acronym("PKO Ekstraklasa") is None
    assert acronym("Warszawa") is None


def test_organisation_matches_by_acronym_in_its_case():
    club = {"name": "Paris Saint-Germain", "type": "ORGANIZACJA"}
    assert _marked("PSG wygrało, kibice PSG-u szaleli, a psg nie.", club) == ["PSG", "PSG-u"]


def test_person_gets_no_acronym():
    assert "JK" not in names_of({"name": "Jan Kowalski", "type": "OSOBA"})


def test_shouted_alias_is_a_word_not_an_acronym():
    coach = {"name": "Krzysztof Wielgosz", "type": "OSOBA", "aliases": ["PROFESOR"]}
    assert _marked("Kibice zwą go Profesorem.", coach) == ["Profesorem"]


def test_club_matches_by_its_capitalised_first_word():
    club = {"name": "Pogoń Szczecin", "type": "ORGANIZACJA"}
    text = "Pogoń Szczecin wygrała. Kibice Pogoni świętują, a pogoń za liderem trwa."
    assert _marked(text, club) == ["Pogoń Szczecin", "Pogoni"]
    assert "Akademia" not in names_of({"name": "Akademia Sportowa Lublin", "type": "ORGANIZACJA"})


def test_shared_surname_is_left_to_initials():
    text = "Gola strzelił T. Nowicki, a P. Nowicki nie obronił. Nowicki się cieszył."
    brothers = [
        {"name": "Tomasz Nowicki", "type": "OSOBA"},
        {"name": "Paweł Nowicki", "type": "OSOBA"},
    ]
    tomasz, pawel = with_mentions(text, brothers)[0]
    assert [text[a:b] for a, b in tomasz["marks"]] == ["T. Nowicki"]
    assert [text[a:b] for a, b in pawel["marks"]] == ["P. Nowicki"]


def test_place_after_a_preposition_inside_a_longer_name_is_marked_too():
    text = "Spółka zajmie się terminalem instalacyjnym w Gdyni."
    entities = [
        {"name": "Gdynia", "type": "MIEJSCE"},
        {"name": "Terminal instalacyjny w Gdyni", "aliases": ["terminalem instalacyjnym w Gdyni"]},
    ]
    gdynia, terminal = with_mentions(text, entities)[0]
    assert [text[a:b] for a, b in gdynia["marks"]] == ["Gdyni"]
    assert [text[a:b] for a, b in terminal["marks"]] == ["terminalem instalacyjnym w Gdyni"]
    assert gdynia["spans"] == [[0, len(text)]] and gdynia["inferred"] == []


def test_place_that_is_part_of_a_name_is_not_marked():
    text = "Pogoń Szczecin wygrała z Zarządem Portu Gdynia."
    entities = [
        {"name": "Szczecin", "type": "MIEJSCE"},
        {"name": "Gdynia", "type": "MIEJSCE"},
        {"name": "Pogoń Szczecin", "type": "ORGANIZACJA"},
        {"name": "Zarząd Portu Gdynia", "aliases": ["Zarządem Portu Gdynia"]},
    ]
    szczecin, gdynia, *_ = with_mentions(text, entities)[0]
    assert szczecin["marks"] == [] and gdynia["marks"] == []
