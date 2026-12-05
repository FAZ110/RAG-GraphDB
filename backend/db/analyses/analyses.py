import uuid
from collections import Counter
from collections.abc import Mapping
from typing import Any

from db.access import gate
from db.access.queries import load_queries
from db.access.runner import Runner
from db.access.scopes import SpaceScope, UserScope
from db.driver import translates_neo4j_errors
from db.errors import RevisionConflictError
from db.graph.reads import _edge, _node
from schemas.analyses import LOCAL_PREFIX

_QUERIES = load_queries(__file__)
# The entity types named on an analysis card.
_TOP_LABELS = 4


def _summary(row: Mapping[str, Any]) -> dict:
    summary = {
        "id": row["id"],
        "space_id": row["space_id"],
        "name": row["name"],
        "created_at": row["created_at"].to_native(),
        "updated_at": row["updated_at"].to_native(),
        "entity_count": len(row["labels"]),
        "labels": [
            {"label": label, "count": count}
            for label, count in Counter(row["labels"]).most_common(_TOP_LABELS)
        ],
    }
    if "space_name" in row.keys():
        summary["space_name"] = row["space_name"]
    return summary


def _viewport(row: Mapping[str, Any]) -> dict | None:
    if row["viewport_zoom"] is None:
        return None
    return {"x": row["viewport_x"], "y": row["viewport_y"], "zoom": row["viewport_zoom"]}


def _is_local(entity_id: str) -> bool:
    return entity_id.startswith(LOCAL_PREFIX)


def edge_key(source: str, type_: str, target: str) -> str:
    """How an analysis names a graph relation it leaves off: ids change, these three do not."""
    return f"{source}|{type_}|{target}"


async def _apply(db: Runner, analysis_id: str, changes: dict) -> None:
    """Changes to a canvas: entities placed (added or moved), changed or removed, local relations
    added or removed, graph relations hidden or shown, articles cited or not."""
    params = {"analysis_id": analysis_id}
    if remove := changes.get("remove"):
        await db.run(_QUERIES["remove_entities"], {**params, "ids": remove})
        await db.run(_QUERIES["remove_local_entities"], {**params, "ids": remove})
    place = changes.get("place") or []
    if graph := [e for e in place if not _is_local(e["id"])]:
        await db.run(_QUERIES["place_entities"], {**params, "entities": graph})
    if local := [e for e in place if _is_local(e["id"])]:
        await db.run(_QUERIES["place_local_entities"], {**params, "entities": local})
    if overridden := [e for e in place if e.get("overrides") is not None]:
        await db.run(_QUERIES["override_entities"], {**params, "entities": overridden})
    if ids := changes.get("edges_remove"):
        await db.run(_QUERIES["remove_local_edges"], {**params, "ids": ids})
    if edges := changes.get("edges_add"):
        await db.run(_QUERIES["add_local_edges"], {**params, "edges": edges})
    hide, unhide = changes.get("hide") or [], changes.get("unhide") or []
    if hide or unhide:
        hiding = {**params, "hide": list(dict.fromkeys(hide)), "unhide": unhide}
        await db.run(_QUERIES["hide_edges"], hiding)
    if changes.get("uncite"):
        await db.run(_QUERIES["uncite_articles"], {**params, "ids": changes["uncite"]})
    if changes.get("cite"):
        await db.run(_QUERIES["cite_articles"], {**params, "article_ids": changes["cite"]})


_OVERRIDABLE = ("name", "label", "description", "aliases")


def _overridden(row: Mapping[str, Any]) -> dict:
    """A graph entity as this analysis shows it: with the fields it overrides."""
    node = {**_node(row), "x": row["x"], "y": row["y"]}
    link = dict(row["link"])
    fields = [f for f in link.get("overridden") or [] if f in _OVERRIDABLE]
    values = {f: link.get(f) for f in fields}
    node["original"] = {f: node["properties"].get(f) for f in fields}
    node["properties"] = {**node["properties"], **values}
    node["name"] = node["properties"].get("name", "")
    node["label"] = node["properties"].get("label") or node["label"]
    node["overridden"] = fields
    return node


def _local_node(row: Mapping[str, Any]) -> dict:
    node = _node(row)
    node["properties"].pop("analysis_id", None)
    return node


@translates_neo4j_errors
async def list_analyses(scope: SpaceScope) -> list[dict]:
    return [_summary(r) for r in await gate.rows(scope, _QUERIES["list_analyses"])]


@translates_neo4j_errors
async def list_all_analyses(scope: UserScope, limit: int) -> list[dict]:
    """The most recently changed analyses across every space of the owner."""
    rows = await gate.rows(scope, _QUERIES["list_all_analyses"], {"limit": limit})
    return [_summary(r) for r in rows]


@translates_neo4j_errors
async def get_analysis(scope: SpaceScope, analysis_id: str) -> dict | None:
    """The analysis with its entities where they stand on the canvas and the edges among them."""
    params = {"analysis_id": analysis_id}

    async def work(db: Runner) -> dict | None:
        row = await db.single(_QUERIES["analysis"], params)
        if row is None:
            return None
        hidden = set(row["hidden_edges"])
        graph = [_overridden(r) for r in await db.rows(_QUERIES["analysis_entities"], params)]
        local = [
            {**_local_node(r), "x": r["x"], "y": r["y"], "local": True}
            for r in await db.rows(_QUERIES["analysis_local_entities"], params)
        ]
        placed = {e["id"] for e in graph} | {e["id"] for e in local}
        edges = [
            e
            for e in map(_edge, await db.rows(_QUERIES["analysis_edges"], params))
            if edge_key(e["source"], e["type"], e["target"]) not in hidden
        ]
        # All of them, also those to an entity off the canvas: placed again, it shows them.
        local_edges = [
            {**e, "local": True}
            for e in map(_edge, await db.rows(_QUERIES["analysis_local_edges"], params))
        ]
        drawn = [e for e in local_edges if e["source"] in placed and e["target"] in placed]
        for entity in local:
            entity["degree"] = sum(entity["id"] in (e["source"], e["target"]) for e in drawn)
        return {
            **_summary(row),
            "revision": row["revision"],
            "viewport": _viewport(row),
            "article_ids": row["article_ids"],
            "hidden_edges": row["hidden_edges"],
            "entities": graph + local,
            "edges": edges + local_edges,
        }

    return await gate.read(scope, work)


@translates_neo4j_errors
async def create_analysis(
    scope: SpaceScope, name: str, entities: list[dict], article_ids: list[str]
) -> dict:
    analysis_id = str(uuid.uuid4())

    async def work(db: Runner) -> None:
        await db.run(_QUERIES["create_analysis"], {"analysis_id": analysis_id, "name": name})
        await _apply(db, analysis_id, {"place": entities, "cite": article_ids})

    await gate.write(scope, work)
    return await get_analysis(scope, analysis_id)


@translates_neo4j_errors
async def update_analysis(scope: SpaceScope, analysis_id: str, changes: dict) -> bool:
    """Rename it or remember its viewport; the canvas revision stays."""
    params = {"analysis_id": analysis_id, "changes": changes}
    return bool(await gate.change(scope, _QUERIES["update_analysis"], params))


@translates_neo4j_errors
async def change_canvas(
    scope: SpaceScope, analysis_id: str, revision: int, changes: dict
) -> dict | None:
    """Apply what changed on the canvas since `revision`. None if there is no such analysis;
    raises RevisionConflictError when it was saved elsewhere since `revision`."""

    async def work(db: Runner) -> dict | None:
        params = {"analysis_id": analysis_id, "revision": revision}
        claim = await db.single(_QUERIES["claim_revision"], params)
        if claim is None:
            return None
        if not claim["current"]:
            raise RevisionConflictError(f"Analysis is at revision {claim['revision']}")
        await _apply(db, analysis_id, changes)
        return {"revision": claim["revision"], "updated_at": claim["updated_at"].to_native()}

    return await gate.write(scope, work)


@translates_neo4j_errors
async def reorder_analyses(scope: UserScope, analysis_ids: list[str]) -> None:
    """Analyses in the order they were arranged in, across the owner's spaces;
    unknown ids and other owners' analyses are skipped."""
    await gate.change(scope, _QUERIES["reorder_analyses"], {"analysis_ids": analysis_ids})


@translates_neo4j_errors
async def delete_analysis(scope: SpaceScope, analysis_id: str) -> bool:
    params = {"analysis_id": analysis_id}

    async def work(db: Runner) -> bool:
        await db.run(_QUERIES["delete_local_edges"], params)
        await db.run(_QUERIES["delete_local_entities"], params)
        return (await db.single(_QUERIES["delete_analysis"], params))["deleted"] > 0

    return await gate.write(scope, work)
