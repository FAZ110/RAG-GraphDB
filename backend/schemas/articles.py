from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints


class ArticleIn(BaseModel):
    url: str = ""
    title: str = ""
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ArticlesUpload(BaseModel):
    articles: list[ArticleIn]
    provider: str = "local"
    force: bool = False


class Article(BaseModel):
    id: str
    url: str | None
    title: str | None
    status: str
    error: str | None
    nodes_count: int | None
    edges_count: int | None
    created_at: datetime
    processed_at: datetime | None
    batch_id: str | None = None
    extraction_preset: str | None = None
    extraction_labels: list[str] | None = None
    extraction_strict_labels: bool | None = None


Span = tuple[int, int]


class MentionedEntity(BaseModel):
    id: str
    name: str
    label: str
    marks: list[Span] = []
    spans: list[Span] = []
    inferred: list[Span] = []


class ArticleRelationship(BaseModel):
    id: str
    source: str
    source_label: str
    type: str
    target: str
    target_label: str
    spans: list[Span] = []


class ArticleDetail(Article):
    content: str
    entities: list[MentionedEntity]
    relationships: list[ArticleRelationship]


class ArticlesRetry(BaseModel):
    article_ids: list[str] | None = None
    provider: str | None = None
    status: Literal["error", "cancelled"] = "error"


class ArticlesDelete(BaseModel):
    article_ids: Annotated[list[str], Field(min_length=1)]


class ArticlesDeleted(BaseModel):
    deleted: list[str]
    processing: list[str]
