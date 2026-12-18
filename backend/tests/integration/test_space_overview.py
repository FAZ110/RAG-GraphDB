"""What the space list, a space's dashboard and the start page report about one's own data."""

from tests.integration.sample_graph import ARTICLE_A, ARTICLE_B


def fill(space, extract):
    for letter, (text, graph) in {"A": ARTICLE_A, "B": ARTICLE_B}.items():
        extract(space, text, graph, f"https://x.pl/{letter}", f"Artykuł {letter}")


def new_space(client, user, name: str) -> str:
    r = client.post("/spaces", json={"name": name}, headers=user.headers)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_reorder_spaces_and_ignore_foreign_ids(client, alice, bob):
    ids = [new_space(client, alice, n) for n in ("A", "B", "C")]
    foreign = new_space(client, bob, "Obca")

    order = [ids[2], foreign, ids[0], ids[1]]
    r = client.put("/spaces/order", json={"space_ids": order}, headers=alice.headers)
    assert r.status_code == 204

    listed = [s["name"] for s in client.get("/spaces", headers=alice.headers).json()]
    assert listed == ["C", "A", "B"]
    assert [s["id"] for s in client.get("/spaces", headers=bob.headers).json()] == [foreign]


def test_rename_space_and_name_clash(client, alice, bob, space):
    other = new_space(client, alice, "Druga")

    r = client.patch(f"/spaces/{other}", json={"name": "Nowa"}, headers=alice.headers)
    assert (r.status_code, r.json()["name"]) == (200, "Nowa")
    r = client.patch(f"/spaces/{other}", json={"name": "Przestrzeń"}, headers=alice.headers)
    assert r.status_code == 409
    # Names are unique per owner, not globally.
    assert client.post("/spaces", json={"name": "Nowa"}, headers=bob.headers).status_code == 201


def test_space_stats_after_extraction(client, alice, space, extract):
    fill(space, extract)

    stats = client.get(f"/spaces/{space}/stats", headers=alice.headers).json()
    assert stats["articles"]["total"] == 2
    assert {k: v for k, v in stats["articles"]["by_status"].items() if v} == {"ok": 2}
    assert stats["entities"] == {
        "total": 5,
        "by_label": [{"label": "OSOBA", "count": 3}, {"label": "KLUB", "count": 2}],
    }
    assert stats["relationships"] == 5


def test_space_pulse_counts_new_since(client, alice, space, extract):
    fill(space, extract)

    pulse = client.get(f"/spaces/{space}/pulse", headers=alice.headers).json()
    assert (pulse["articles"], pulse["entities"], pulse["analyses"]) == (2, 5, 0)
    assert [(d["articles"], d["entities"]) for d in pulse["activity"]] == [(2, 5)]

    later = client.get(
        f"/spaces/{space}/pulse", params={"since": "2999-01-01T00:00:00Z"}, headers=alice.headers
    ).json()
    assert (later["new_articles"], later["new_entities"], later["edited_analyses"]) == (0, 0, 0)


def test_home_totals_and_recent(client, alice, space, extract):
    fill(space, extract)

    home = client.get("/home", headers=alice.headers).json()
    assert home["since"] is None
    totals = home["totals"]
    assert (totals["spaces"], totals["articles"], totals["entities"]) == (1, 2, 5)
    assert totals["week_articles"] == 2
    assert [s["id"] for s in home["recent_spaces"]] == [space]
    assert sorted(a["title"] for a in home["recent_articles"]) == ["Artykuł A", "Artykuł B"]
    assert home["failed"] == []

    # A reload within the same visit still counts from the (absent) previous visit.
    assert client.get("/home", headers=alice.headers).json()["since"] is None


def test_similar_finds_entity_about_to_be_duplicated(client, alice, space, extract):
    fill(space, extract)
    path = f"/spaces/{space}/graph/nodes/similar"

    r = client.post(path, json={"name": "jan", "label": "OSOBA"}, headers=alice.headers)
    assert r.status_code == 200, r.text
    assert [h["name"] for h in r.json()] == ["Jan"]

    r = client.post(path, json={"name": "Zupełnie Ktoś", "label": "OSOBA"}, headers=alice.headers)
    assert r.json() == []
