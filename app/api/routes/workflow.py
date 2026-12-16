"""
Workflow Execution API Route.
"""

from typing import Optional, Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.api.routes.auth import require_admin
from app.graph.workflow import run_verdict_pipeline
from app.utils.logging import logger

router = APIRouter(prefix="/workflow", tags=["Workflow"])


class RunWorkflowRequest(BaseModel):
    mode: Literal["publish", "buffer", "draft"] = "publish"
    name: Optional[str] = None
    category: Optional[str] = None
    jurisdiction: Optional[str] = None
    article_type: Optional[str] = "VERDICT_BRIEF"  # "VERDICT_BRIEF" or "LEGAL_NEWS"
    news_angle: Optional[str] = None


@router.post("/run")
async def trigger_workflow(req: RunWorkflowRequest, _admin: dict = Depends(require_admin)):
    """Executes a complete LangGraph cycle for a Verdict or Legal News story."""
    try:
        result = await run_verdict_pipeline(
            mode=req.mode,
            topic_name=req.name,
            target_jurisdiction=req.jurisdiction,
            target_category=req.category,
            article_type=req.article_type or "VERDICT_BRIEF",
            news_angle=req.news_angle,
        )
        return {
            "status": "success",
            "workflow_result": {
                "topic": result.get("topic"),
                "status": result.get("status"),
                "article_title": result.get("article", {}).get("title"),
                "article_type": result.get("article_type", "VERDICT_BRIEF"),
                "score": result.get("evaluation", {}).get("overall_score"),
                "passed": result.get("evaluation", {}).get("passed"),
                "published_article_id": result.get("published_article_id"),
            }
        }
    except Exception as e:
        logger.error(f"Workflow execution failure: {e}")
        raise HTTPException(status_code=500, detail=str(e))

from fastapi import BackgroundTasks
from app.database.session import SessionLocal
from app.database.models import SystemSetting
from uuid import uuid4, UUID
import json


def store_job(job, data):
    with SessionLocal() as db:
        row = db.query(SystemSetting).filter_by(key=job).first()
        if not row:
            row = SystemSetting(key=job)
            db.add(row)
        row.value = json.dumps(data)
        db.commit()


async def execute_job(job, req, admin):
    try:
        result = (await trigger_workflow(req, admin))["workflow_result"]
        store_job(job, {"status": result.get("status") or "FAILED", "article_id": result.get("published_article_id")})
    except Exception:
        store_job(job, {"status": "FAILED"})


@router.post("/jobs", status_code=202)
async def submit_job(req: RunWorkflowRequest, tasks: BackgroundTasks, admin=Depends(require_admin)):
    job = str(uuid4())
    store_job("job:" + job, {"status": "RUNNING"})
    tasks.add_task(execute_job, "job:" + job, req, admin)
    return {"id": job}


@router.get("/jobs/{job_id}")
def job_status(job_id: UUID, admin=Depends(require_admin)):
    with SessionLocal() as db:
        row = db.query(SystemSetting).filter_by(key="job:" + str(job_id)).first()
        if not row:
            raise HTTPException(404, "Unknown job")
        return json.loads(row.value)
