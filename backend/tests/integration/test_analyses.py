import pytest

from tests.integration.conftest import cypher


@pytest.fixture
def entity_ids(client, alice, space) -> list[str]:
    ids = []
    for name in ("Jan Kowalski", "Anna Nowak"):
        r = client.post(
            f"/spaces/{space}/graph/nodes", json={"name": name, "label": "OSOBA"},
            headers=alice.headers,
        )  # fmt: skip
        assert r.status_code == 201, r.text
        ids.append(r.json()["id"])
    return ids


def create(client, user, space, **body) -> dict:
    r = client.post(f"/spaces/{space}/analyses", json=body, headers=user.headers)
    assert r.status_code == 201, r.text
    return r.json()


def canvas(client, user, space, analysis_id, **changes):
    return client.patch(
        f"/spaces/{space}/analyses/{analysis_id}/canvas", json=changes, headers=user.headers
    )


def test_create_rename_list_delete(client, alice, space):
    analysis = create(client, alice, space)
    assert analysis["name"] == "Nowa analiza"
    path = f"/spaces/{space}/analyses/{analysis['id']}"

    assert client.patch(path, json={"name": "Śledztwo"}, headers=alice.headers).status_code == 204
    listed = client.get("/analyses", headers=alice.headers).json()
    assert [(a["name"], a["space_name"]) for a in listed] == [("Śledztwo", "Przestrzeń")]

    assert client.delete(path, headers=alice.headers).status_code == 204
    assert client.get(path, headers=alice.headers).status_code == 404


def test_canvas_save_places_entities_and_bumps_revision(client, alice, space, entity_ids):
    analysis = create(client, alice, space)
    place = [{"id": entity_ids[0], "x": 10, "y": 20}]
    r = canvas(client, alice, space, analysis["id"], revision=analysis["revision"], place=place)
    assert r.status_code == 200, r.text
    assert r.json()["revision"] > analysis["revision"]

    saved = client.get(f"/spaces/{space}/analyses/{analysis['id']}", headers=alice.headers).json()
    assert [(e["id"], e["x"], e["y"]) for e in saved["entities"]] == [(entity_ids[0], 10, 20)]


def test_canvas_stale_revision_409_and_data_kept(client, alice, space, entity_ids):
    analysis = create(client, alice, space)
    stale = analysis["revision"]
    first = [{"id": entity_ids[0], "x": 1, "y": 1}]
    second = [{"id": entity_ids[1], "x": 2, "y": 2}]

    assert (
        canvas(client, alice, space, analysis["id"], revision=stale, place=first).status_code == 200
    )
    r = canvas(client, alice, space, analysis["id"], revision=stale, place=second)
    assert r.status_code == 409

    saved = client.get(f"/spaces/{space}/analyses/{analysis['id']}", headers=alice.headers).json()
    assert [e["id"] for e in saved["entities"]] == [entity_ids[0]]


def test_canvas_rejects_same_entity_twice(client, alice, space, entity_ids):
    analysis = create(client, alice, space)
    place = [{"id": entity_ids[0], "x": 1, "y": 1}, {"id": entity_ids[0], "x": 2, "y": 2}]
    r = canvas(client, alice, space, analysis["id"], revision=analysis["revision"], place=place)
    assert r.status_code == 422


def test_reorder_analyses(client, alice, space):
    ids = [create(client, alice, space, name=f"A{i}")["id"] for i in range(3)]
    r = client.put("/analyses/order", json={"analysis_ids": ids[::-1]}, headers=alice.headers)
    assert r.status_code == 204
    assert [a["id"] for a in client.get("/analyses", headers=alice.headers).json()] == ids[::-1]


def test_empty_name_rejected(client, alice, space):
    analysis = create(client, alice, space)
    path = f"/spaces/{space}/analyses/{analysis['id']}"
    assert client.patch(path, json={"name": "  "}, headers=alice.headers).status_code == 422


# Local edits: entities, relations and overrides that live only in one analysis.

LOCAL = {"id": "local:1", "x": 0, "y": 0, "local": {"name": "Hipoteza", "label": "OSOBA"}}
LOCAL_EDGE = {"id": "local:e1", "source": "local:1", "type": "ZNA"}


def get(client, user, space, analysis_id) -> dict:
    r = client.get(f"/spaces/{space}/analyses/{analysis_id}", headers=user.headers)
    assert r.status_code == 200, r.text
    return r.json()


def saved(client, user, space, analysis_id, **changes) -> dict:
    revision = get(client, user, space, analysis_id)["revision"]
    r = canvas(client, user, space, analysis_id, revision=revision, **changes)
    assert r.status_code == 200, r.text
    return get(client, user, space, analysis_id)


def with_local(client, alice, space, entity_ids) -> dict:
    analysis = create(client, alice, space, entities=[{"id": entity_ids[0], "x": 5, "y": 5}])
    edge = {**LOCAL_EDGE, "target": entity_ids[0]}
    return saved(client, alice, space, analysis["id"], place=[LOCAL], edges_add=[edge])


def test_local_entity_and_edge_round_trip(client, alice, space, entity_ids):
    got = with_local(client, alice, space, entity_ids)
    local = next(e for e in got["entities"] if e["id"] == "local:1")
    assert local["local"] is True
    assert (local["name"], local["label"], local["degree"]) == ("Hipoteza", "OSOBA", 1)
    edge = next(e for e in got["edges"] if e["id"] == "local:e1")
    assert edge["local"] is True
    assert (edge["source"], edge["target"], edge["type"]) == ("local:1", entity_ids[0], "ZNA")
    found = cypher("MATCH (n:Entity {name: 'Hipoteza'}) RETURN n.id AS id")
    assert found == []


def test_override_stays_in_its_analysis(client, alice, space, entity_ids):
    place = [{"id": entity_ids[0], "x": 0, "y": 0}]
    first = create(client, alice, space, entities=place)
    second = create(client, alice, space, entities=place)
    over = [{**place[0], "overrides": {"name": "Inny", "description": None}}]

    got = saved(client, alice, space, first["id"], place=over)
    [entity] = got["entities"]
    assert entity["name"] == "Inny"
    assert sorted(entity["overridden"]) == ["description", "name"]
    assert entity["properties"]["description"] is None
    assert entity["original"] == {"name": "Jan Kowalski", "description": None}

    [other] = get(client, alice, space, second["id"])["entities"]
    assert (other["name"], other["overridden"]) == ("Jan Kowalski", [])
    [graph] = cypher("MATCH (n:Entity {id: $id}) RETURN n.name AS name", id=entity_ids[0])
    assert graph["name"] == "Jan Kowalski"

    got = saved(client, alice, space, first["id"], place=[{**place[0], "overrides": {}}])
    [entity] = got["entities"]
    assert (entity["name"], entity["overridden"]) == ("Jan Kowalski", [])


def test_hidden_edge_only_in_its_analysis(client, alice, space, entity_ids):
    a, b = entity_ids
    r = client.post(
        f"/spaces/{space}/graph/edges", json={"source_id": a, "target_id": b, "type": "ZNA"},
        headers=alice.headers,
    )  # fmt: skip
    assert r.status_code == 201, r.text
    place = [{"id": a, "x": 0, "y": 0}, {"id": b, "x": 1, "y": 1}]
    first = create(client, alice, space, entities=place)
    second = create(client, alice, space, entities=place)
    key = f"{a}|ZNA|{b}"

    got = saved(client, alice, space, first["id"], hide=[key])
    assert (got["edges"], got["hidden_edges"]) == ([], [key])
    assert len(get(client, alice, space, second["id"])["edges"]) == 1

    got = saved(client, alice, space, first["id"], unhide=[key])
    assert (len(got["edges"]), got["hidden_edges"]) == (1, [])


def test_removing_local_entity_drops_its_edges(client, alice, space, entity_ids):
    got = with_local(client, alice, space, entity_ids)
    got = saved(client, alice, space, got["id"], remove=["local:1"])
    assert [e["id"] for e in got["entities"]] == [entity_ids[0]]
    assert got["edges"] == []
    assert cypher("MATCH (n:LocalEntity|LocalEdge) RETURN count(n) AS n") == [{"n": 0}]


def test_overlay_stale_revision_409(client, alice, space, entity_ids):
    analysis = create(client, alice, space, entities=[{"id": entity_ids[0], "x": 0, "y": 0}])
    stale = analysis["revision"]
    assert (
        canvas(client, alice, space, analysis["id"], revision=stale, place=[LOCAL]).status_code
        == 200
    )
    edge = {**LOCAL_EDGE, "target": entity_ids[0]}
    r = canvas(client, alice, space, analysis["id"], revision=stale, edges_add=[edge])
    assert r.status_code == 409
    assert cypher("MATCH (n:LocalEdge) RETURN count(n) AS n") == [{"n": 0}]


def test_delete_analysis_removes_local_nodes(client, alice, space, entity_ids):
    got = with_local(client, alice, space, entity_ids)
    path = f"/spaces/{space}/analyses/{got['id']}"
    assert client.delete(path, headers=alice.headers).status_code == 204
    assert cypher("MATCH (n:LocalEntity|LocalEdge) RETURN count(n) AS n") == [{"n": 0}]


def test_local_payload_rules(client, alice, space, entity_ids):
    analysis = create(client, alice, space)
    rev = analysis["revision"]
    not_local = [{"id": entity_ids[0], "x": 0, "y": 0, "local": {"name": "X", "label": "OSOBA"}}]
    assert (
        canvas(client, alice, space, analysis["id"], revision=rev, place=not_local).status_code
        == 422
    )
    overriding = [{"id": "local:1", "x": 0, "y": 0, "overrides": {"name": "X"}}]
    assert (
        canvas(client, alice, space, analysis["id"], revision=rev, place=overriding).status_code
        == 422
    )


def test_merge_moves_overlay(client, alice, space, entity_ids):
    keep, dup = entity_ids
    analysis = create(client, alice, space, entities=[{"id": dup, "x": 0, "y": 0}])
    saved(
        client, alice, space, analysis["id"],
        place=[LOCAL, {"id": dup, "x": 0, "y": 0, "overrides": {"name": "X"}}],
        edges_add=[{**LOCAL_EDGE, "target": dup}],
        hide=[f"{dup}|ZNA|local:1"],
    )  # fmt: skip
    r = client.post(
        f"/spaces/{space}/graph/nodes/merge", json={"keep_id": keep, "merge_id": dup},
        headers=alice.headers,
    )  # fmt: skip
    assert r.status_code == 200, r.text

    got = get(client, alice, space, analysis["id"])
    entity = next(e for e in got["entities"] if e["id"] == keep)
    assert (entity["name"], entity["overridden"]) == ("X", ["name"])
    [edge] = got["edges"]
    assert (edge["id"], edge["target"]) == ("local:e1", keep)
    assert got["hidden_edges"] == [f"{keep}|ZNA|local:1"]


def test_merge_drops_relations_between_the_two(client, alice, space, entity_ids):
    keep, dup = entity_ids
    analysis = create(
        client, alice, space, entities=[{"id": i, "x": 0, "y": 0} for i in entity_ids]
    )
    between = {"id": "local:e2", "source": keep, "target": dup, "type": "ZNA"}
    saved(
        client, alice, space, analysis["id"],
        edges_add=[between], hide=[f"{dup}|ZNA|{keep}"],
    )  # fmt: skip
    r = client.post(
        f"/spaces/{space}/graph/nodes/merge", json={"keep_id": keep, "merge_id": dup},
        headers=alice.headers,
    )  # fmt: skip
    assert r.status_code == 200, r.text

    got = get(client, alice, space, analysis["id"])
    assert got["edges"] == []
    assert got["hidden_edges"] == []
    assert cypher("MATCH (n:LocalEdge) RETURN count(n) AS n") == [{"n": 0}]


def test_deleting_entity_drops_local_edges_to_it(client, alice, space, entity_ids):
    got = with_local(client, alice, space, entity_ids)
    r = client.delete(f"/spaces/{space}/graph/nodes/{entity_ids[0]}", headers=alice.headers)
    assert r.status_code == 204
    assert get(client, alice, space, got["id"])["edges"] == []
    assert cypher("MATCH (n:LocalEdge) RETURN count(n) AS n") == [{"n": 0}]


def test_local_edge_kept_when_endpoint_off_canvas(client, alice, space, entity_ids):
    got = with_local(client, alice, space, entity_ids)
    got = saved(client, alice, space, got["id"], remove=[entity_ids[0]])
    assert [e["id"] for e in got["edges"]] == ["local:e1"]
    [local] = got["entities"]
    assert local["degree"] == 0


def test_rejects_overrides_that_would_break_the_analysis(client, alice, space, entity_ids):
    analysis = create(client, alice, space, entities=[{"id": entity_ids[0], "x": 0, "y": 0}])
    rev = analysis["revision"]
    for field in ("name", "label", "aliases"):
        place = [{"id": entity_ids[0], "x": 0, "y": 0, "overrides": {field: None}}]
        r = canvas(client, alice, space, analysis["id"], revision=rev, place=place)
        assert r.status_code == 422, field
    bare_local = [{"id": "local:x", "x": 0, "y": 0}]
    r = canvas(client, alice, space, analysis["id"], revision=rev, place=bare_local)
    assert r.status_code == 422
