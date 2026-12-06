from datetime import UTC, datetime, timedelta

from db.access import gate
from db.access.queries import load_queries
from db.access.runner import Runner
from db.access.scopes import SpaceScope
from db.driver import translates_neo4j_errors

_QUERIES = load_queries(__file__)
PULSE_DAYS = 14


def _native(row) -> dict:
    return {k: v.to_native() if hasattr(v, "to_native") else v for k, v in row.items()}


@translates_neo4j_errors
async def space_pulse(scope: SpaceScope, since: datetime | None) -> dict:
    now = datetime.now(UTC)
    start = (now - timedelta(days=PULSE_DAYS - 1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )

    async def work(db: Runner) -> tuple:
        totals = await db.single(_QUERIES["pulse_totals"], {"since": since}, strict=True)
        counts = await db.rows(_QUERIES["pulse_activity"], {"start": start})
        return dict(totals), [_native(r) for r in counts]

    totals, counts = await gate.read(scope, work)
    days: dict = {}
    for r in counts:
        day = days.setdefault(
            r["day"], {"day": r["day"], "articles": 0, "analyses": 0, "entities": 0}
        )
        day[r["kind"]] = r["count"]
    return {**totals, "activity": list(days.values())}
