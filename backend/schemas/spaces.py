from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from schemas.graph import Identifier

SpaceName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class SpaceCreate(BaseModel):
    name: SpaceName


class SpaceUpdate(BaseModel):
    name: SpaceName


class ExtractionPreset(BaseModel):
    key: str
    name: str
    description: str
    rules: str


class LabelDomain(BaseModel):
    key: str
    name: str
    labels: list[str]


class ExtractionPrompt(BaseModel):
    scope: str
    user: str
    label_rule: str
    strict_label_rule: str


class ExtractionSettings(BaseModel):
    preset: str | None
    labels: list[str]
    strict_labels: bool
    presets: list[ExtractionPreset]
    domains: list[LabelDomain]
    prompt: ExtractionPrompt


class ExtractionSettingsUpdate(BaseModel):
    preset: str | None = None
    strict_labels: bool = False
    labels: Annotated[list[Identifier], Field(min_length=1, max_length=50)] | None = None


class SpaceOrder(BaseModel):
    space_ids: list[str]


class Space(BaseModel):
    id: str
    name: str
    created_at: datetime
    article_count: int
    entity_count: int


class ArticleStats(BaseModel):
    total: int
    by_status: dict[str, int]


class LabelCount(BaseModel):
    label: str
    count: int


class EntityStats(BaseModel):
    total: int
    by_label: list[LabelCount]


class SpaceStats(BaseModel):
    articles: ArticleStats
    entities: EntityStats
    relationships: int


class PulseDay(BaseModel):
    day: date
    articles: int
    analyses: int
    entities: int


class SpacePulse(BaseModel):
    articles: int
    entities: int
    analyses: int
    new_articles: int
    new_entities: int
    edited_analyses: int
    activity: list[PulseDay]
