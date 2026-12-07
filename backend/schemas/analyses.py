from datetime import datetime
from typing import Annotated, Any

from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator

from schemas.graph import Identifier, Text
from schemas.spaces import LabelCount

AnalysisName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
# Analyses grow to hundreds of entities; this only guards against runaway clients.
_MAX_ENTITIES = 2000
_MAX_ARTICLES = 500


# Entities and relations made in an analysis live only there; their ids say so.
LOCAL_PREFIX = "local:"


class LocalFields(BaseModel):
    name: Text
    label: Identifier
    description: str | None = None
    aliases: list[Text] = []


class Overrides(BaseModel):
    """Fields of a graph entity changed in one analysis; only the fields sent are overridden."""

    name: Text | None = None
    label: Identifier | None = None
    description: str | None = None
    aliases: list[Text] | None = None

    @model_validator(mode="after")
    def _only_description_empties(self):
        # Overridden to null, these would leave the analysis without a name or type to show.
        for field in ("name", "label", "aliases"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"'{field}' cannot be overridden to empty")
        return self


class PlacedEntity(BaseModel):
    id: str
    x: float
    y: float
    # A local entity's fields, sent whole; a graph entity's overrides, sent whole (`{}` drops them).
    local: LocalFields | None = None
    overrides: Overrides | None = None

    @model_validator(mode="after")
    def _fits_its_kind(self):
        is_local = self.id.startswith(LOCAL_PREFIX)
        if self.local is not None and not is_local:
            raise ValueError("Only a local entity has local fields")
        if self.local is None and is_local:
            raise ValueError("A local entity is sent with its fields")
        if self.overrides is not None and is_local:
            raise ValueError("A local entity is changed through its fields, not overrides")
        return self


class LocalEdge(BaseModel):
    id: Annotated[str, StringConstraints(pattern=f"^{LOCAL_PREFIX}")]
    source: str
    target: str
    type: Identifier


def _unique(entities: list[PlacedEntity]) -> list[PlacedEntity]:
    if len({e.id for e in entities}) != len(entities):
        raise ValueError("Each entity can stand on the canvas once")
    return entities


Placement = Annotated[list[PlacedEntity], Field(max_length=_MAX_ENTITIES), AfterValidator(_unique)]
ArticleIds = Annotated[list[str], Field(max_length=_MAX_ARTICLES)]
EntityIds = Annotated[list[str], Field(max_length=_MAX_ENTITIES)]


class Viewport(BaseModel):
    x: float
    y: float
    zoom: float = Field(gt=0)


class AnalysisCreate(BaseModel):
    name: AnalysisName = "Nowa analiza"
    entities: Placement = []
    article_ids: ArticleIds = []


class AnalysisUpdate(BaseModel):
    """Only the fields sent are changed."""

    name: AnalysisName | None = None
    viewport: Viewport | None = None


class CanvasChanges(BaseModel):
    """What changed since `revision`, the one the canvas was loaded or last saved at."""

    revision: int = Field(ge=0)
    # Entities added or moved.
    place: Placement = []
    remove: EntityIds = []
    cite: ArticleIds = []
    uncite: ArticleIds = []
    edges_add: Annotated[list[LocalEdge], Field(max_length=_MAX_ENTITIES)] = []
    edges_remove: EntityIds = []
    # Graph relations by "source|type|target", left off this analysis or brought back.
    hide: EntityIds = []
    unhide: EntityIds = []


class CanvasSaved(BaseModel):
    revision: int
    updated_at: datetime


class AnalysisSummary(BaseModel):
    id: str
    space_id: str
    name: str
    created_at: datetime
    updated_at: datetime
    entity_count: int
    # The most common entity types on the canvas.
    labels: list[LabelCount]


class AnalysisListItem(AnalysisSummary):
    space_name: str


class CanvasEntity(BaseModel):
    id: str
    label: str
    name: str
    degree: int
    properties: dict[str, Any]
    x: float
    y: float
    overridden: list[str] = []
    # What the graph has for the overridden fields.
    original: dict[str, Any] = {}
    local: bool = False


class Edge(BaseModel):
    id: str
    source: str
    target: str
    type: str
    local: bool = False


class Analysis(AnalysisSummary):
    revision: int
    viewport: Viewport | None
    entities: list[CanvasEntity]
    edges: list[Edge]
    article_ids: list[str]
    hidden_edges: list[str]


class AnalysisOrder(BaseModel):
    analysis_ids: list[str] = Field(max_length=_MAX_ENTITIES)
