from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status

from api.dependencies import Owner, SpaceAccess, space_scope
from db.errors import SpaceNameTakenError
from db.spaces.pulse import space_pulse
from db.spaces.spaces import (
    create_space,
    delete_space,
    get_extraction_settings,
    get_space,
    list_spaces,
    queued_tokens,
    rename_space,
    reorder_spaces,
    set_extraction_settings,
)
from db.spaces.stats import space_stats
from schemas.spaces import (
    ExtractionSettings,
    ExtractionSettingsUpdate,
    Space,
    SpaceCreate,
    SpaceOrder,
    SpacePulse,
    SpaceStats,
    SpaceUpdate,
)
from services.jobs.extraction import drop_tasks
from services.llm_service import (
    DEFAULT_LABELS,
    EXTRACTION_PRESETS,
    LABEL_DOMAINS,
    extraction_prompt_preview,
)

router = APIRouter(prefix="/spaces", tags=["spaces"])


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Space not found")


def _name_taken(name: str) -> HTTPException:
    return HTTPException(status_code=409, detail=f"Space '{name}' already exists")


@router.get("", response_model=list[Space])
async def get_spaces(owner: Owner):
    return await list_spaces(owner)


@router.post("", response_model=Space, status_code=status.HTTP_201_CREATED)
async def post_space(body: SpaceCreate, owner: Owner):
    try:
        return await create_space(owner, body.name)
    except SpaceNameTakenError as e:
        raise _name_taken(body.name) from e


@router.put("/order", status_code=status.HTTP_204_NO_CONTENT)
async def put_space_order(body: SpaceOrder, owner: Owner):
    await reorder_spaces(owner, body.space_ids)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{space_id}", response_model=Space)
async def get_space_by_id(space: SpaceAccess):
    found = await get_space(space)
    if found is None:
        raise _not_found()
    return found


@router.get("/{space_id}/stats", response_model=SpaceStats)
async def get_space_stats(space: SpaceAccess):
    return await space_stats(space)


@router.get("/{space_id}/pulse", response_model=SpacePulse)
async def get_space_pulse(space: SpaceAccess, since: datetime | None = None):
    return await space_pulse(space, since)


def _effective(settings: dict) -> dict:
    return {
        "preset": settings["preset"] if settings["preset"] in EXTRACTION_PRESETS else None,
        "labels": settings["labels"] or DEFAULT_LABELS,
        "strict_labels": settings["strict_labels"],
        "presets": [{"key": key, **p} for key, p in EXTRACTION_PRESETS.items()],
        "domains": [{"key": key, **d} for key, d in LABEL_DOMAINS.items()],
        "prompt": extraction_prompt_preview(),
    }


@router.get(
    "/{space_id}/extraction-settings",
    response_model=ExtractionSettings,
    dependencies=[Depends(space_scope)],
)
async def get_space_extraction_settings(space: SpaceAccess):
    settings = await get_extraction_settings(space)
    if settings is None:
        raise _not_found()
    return _effective(settings)


@router.put(
    "/{space_id}/extraction-settings",
    response_model=ExtractionSettings,
    dependencies=[Depends(space_scope)],
)
async def put_space_extraction_settings(space: SpaceAccess, body: ExtractionSettingsUpdate):
    if body.preset is not None and body.preset not in EXTRACTION_PRESETS:
        raise HTTPException(status_code=422, detail="Unknown extraction preset")
    labels = list(dict.fromkeys(body.labels)) if body.labels else None
    settings = await set_extraction_settings(space, body.preset, labels, body.strict_labels)
    if settings is None:
        raise _not_found()
    return _effective(settings)


@router.patch("/{space_id}", response_model=Space, dependencies=[Depends(space_scope)])
async def patch_space(space: SpaceAccess, body: SpaceUpdate):
    try:
        space = await rename_space(space, body.name)
    except SpaceNameTakenError as e:
        raise _name_taken(body.name) from e
    if space is None:
        raise _not_found()
    return space


@router.delete(
    "/{space_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(space_scope)]
)
async def remove_space(space: SpaceAccess):
    tokens = await queued_tokens(space)
    if not await delete_space(space):
        raise _not_found()
    await drop_tasks(tokens)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
