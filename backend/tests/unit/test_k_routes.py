from db.graph.explore import k_routes


def links(*pairs: str) -> dict:
    out: dict = {}
    for a, b in pairs:
        out.setdefault(a, set()).add(b)
        out.setdefault(b, set()).add(a)
    return out


def test_shortest_first_and_never_through_an_entity_twice():
    graph = links("ab", "bd", "ac", "cd", "ce", "ed", "aa")
    assert k_routes(graph, "a", "d", 5) == [["a", "b", "d"], ["a", "c", "d"], ["a", "c", "e", "d"]]


def test_no_route():
    assert k_routes(links("ab", "cd"), "a", "d", 3) == []
