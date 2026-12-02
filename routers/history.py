from typing import Any

from fastapi import APIRouter, HTTPException

import database

router = APIRouter(prefix="/api", tags=["history"])


@router.get("/history")
async def list_refactoring_history(limit: int = 50) -> dict[str, Any]:
    items = database.get_refactoring_history(limit=limit)
    return {"status": "success", "count": len(items), "items": items}


@router.get("/analytics")
async def get_analytics() -> dict[str, Any]:
    return {"status": "success", "analytics": database.get_analytics_summary()}


@router.get("/history/{record_id}")
async def get_single_history_record(record_id: int) -> dict[str, Any]:
    record = database.get_refactoring_by_id(record_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Refactoring record #{record_id} not found.")
    return {"status": "success", "record": record}


@router.delete("/history/{record_id}")
async def delete_single_history_record(record_id: int) -> dict[str, Any]:
    deleted = database.delete_refactoring_by_id(record_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Refactoring record #{record_id} not found.")
    return {"status": "success", "deleted_id": record_id}


@router.delete("/history")
async def clear_all_history() -> dict[str, Any]:
    deleted_count = database.clear_refactoring_history()
    return {"status": "success", "deleted_count": deleted_count}