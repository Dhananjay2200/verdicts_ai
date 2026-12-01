"""
Verdicts AI - Autonomous Scheduler & Automation Manager Service.
Persists automation state in PostgreSQL (system_settings) so multi-worker Uvicorn/Gunicorn
deployments share identical live status, run telemetry, and cross-worker start/stop control.
"""

import asyncio
from datetime import datetime, date, timedelta, timezone
import json
import os
from typing import Optional, Dict, Any, Callable
from app.database.session import SessionLocal
from app.database.models import VerdictArticle, SystemSetting
from app.utils.logging import logger

AUTOMATION_STATE_KEY = "automation_state"
_scheduler_task: Optional[asyncio.Task] = None
_stop_event = asyncio.Event()


def _pid_is_alive(pid: Optional[int]) -> bool:
    """Checks whether a local worker PID is still running."""
    if not pid or not isinstance(pid, int) or pid <= 0:
        return False
    if pid == os.getpid():
        return True
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False


def _default_state() -> Dict[str, Any]:
    return {
        "is_running": False,
        "interval_seconds": 300,
        "daily_target": 200,
        "total_runs": 0,
        "successful_runs": 0,
        "failed_runs": 0,
        "last_run_at": None,
        "next_run_at": None,
        "last_reset_at": datetime.combine(date.today(), datetime.min.time()).isoformat(),
        "last_run_result": None,
        "owner_pid": None,
    }


def _parse_iso(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        return datetime.fromisoformat(val)
    except Exception:
        return None


class AutomationManager:
    def _read_state(self) -> Dict[str, Any]:
        state = _default_state()
        db = SessionLocal()
        try:
            row = db.query(SystemSetting).filter(SystemSetting.key == AUTOMATION_STATE_KEY).first()
            if row and row.value:
                loaded = json.loads(row.value)
                if isinstance(loaded, dict):
                    state.update(loaded)

            # Clear stale running flag if the owning worker process restarted/exited
            if state.get("is_running") and not _pid_is_alive(state.get("owner_pid")):
                state["is_running"] = False
                state["owner_pid"] = None
                state["next_run_at"] = None
                if row is not None:
                    row.value = json.dumps(state, default=str)
                    db.commit()
        except Exception as e:
            logger.warning(f"[Automation] Error reading shared state: {e}")
        finally:
            db.close()
        return state

    def _mutate_state(self, mutator: Callable[[Dict[str, Any]], None]) -> Dict[str, Any]:
        state = _default_state()
        db = SessionLocal()
        try:
            query = db.query(SystemSetting).filter(SystemSetting.key == AUTOMATION_STATE_KEY)
            if db.bind and db.bind.dialect.name == "postgresql":
                query = query.with_for_update()
            row = query.first()

            if row and row.value:
                loaded = json.loads(row.value)
                if isinstance(loaded, dict):
                    state.update(loaded)

            mutator(state)
            serialized = json.dumps(state, default=str)
            if row is None:
                row = SystemSetting(key=AUTOMATION_STATE_KEY, value=serialized)
                db.add(row)
            else:
                row.value = serialized
            db.commit()
        except Exception as e:
            db.rollback()
            logger.warning(f"[Automation] Error updating shared state: {e}")
        finally:
            db.close()
        return state

    def get_articles_today_count(self, last_reset_iso: Optional[str] = None) -> int:
        db = SessionLocal()
        try:
            today_start = datetime.combine(date.today(), datetime.min.time())
            last_reset = _parse_iso(last_reset_iso) or today_start
            effective_start = max(today_start, last_reset)
            return db.query(VerdictArticle).filter(VerdictArticle.created_at >= effective_start).count()
        except Exception as e:
            logger.warning(f"Error checking today's articles: {e}")
            return 0
        finally:
            db.close()

    def reset_counter(self) -> Dict[str, Any]:
        """Manually resets the 24-hour daily articles counter across all workers."""
        now_iso = datetime.utcnow().isoformat()
        self._mutate_state(lambda s: s.__setitem__("last_reset_at", now_iso))
        logger.info("[Automation] Daily articles counter has been manually reset.")
        return self.get_status()

    def get_status(self) -> Dict[str, Any]:
        state = self._read_state()
        daily_target = int(state.get("daily_target") or 200)
        interval_seconds = int(state.get("interval_seconds") or 300)
        is_running = bool(state.get("is_running"))
        next_run_dt = _parse_iso(state.get("next_run_at"))

        articles_today = self.get_articles_today_count(state.get("last_reset_at"))
        progress = round((articles_today / daily_target) * 100, 1) if daily_target > 0 else 0

        seconds_until = 0
        if is_running and next_run_dt:
            delta = (next_run_dt - datetime.utcnow()).total_seconds()
            seconds_until = max(0, int(delta))

        now_utc = datetime.now(timezone.utc)
        midnight_utc = (now_utc + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        seconds_until_reset = int((midnight_utc - now_utc).total_seconds())

        return {
            "is_running": is_running,
            "interval_seconds": interval_seconds,
            "interval_minutes": round(interval_seconds / 60, 2),
            "daily_target": daily_target,
            "articles_generated_today": articles_today,
            "progress_percent": min(100.0, progress),
            "seconds_until_next_run": seconds_until,
            "seconds_until_reset": seconds_until_reset,
            "current_cycle_date": now_utc.date().isoformat(),
            "total_runs": int(state.get("total_runs") or 0),
            "successful_runs": int(state.get("successful_runs") or 0),
            "failed_runs": int(state.get("failed_runs") or 0),
            "last_run_at": state.get("last_run_at"),
            "next_run_at": state.get("next_run_at"),
            "last_reset_at": state.get("last_reset_at"),
            "last_run_result": state.get("last_run_result"),
        }

    async def execute_single_autonomous_iteration(self) -> Dict[str, Any]:
        """Executes a single cycle with 100% random AI selection across worldwide legal realms."""
        from app.graph.workflow import run_verdict_pipeline

        def _mark_start(s: Dict[str, Any]) -> None:
            s["total_runs"] = int(s.get("total_runs") or 0) + 1
            s["last_run_at"] = datetime.utcnow().isoformat()

        state = self._mutate_state(_mark_start)
        run_num = int(state.get("total_runs") or 1)
        article_type = "LEGAL_NEWS" if (run_num % 2 == 0) else "VERDICT_BRIEF"

        try:
            logger.info(f"[Automation] Dispatching autonomous run #{run_num}: type={article_type}")
            result = await run_verdict_pipeline(article_type=article_type)
            status = result.get("status")
            success = status in ("SUCCESS", "NOVEL_TOPIC", "NOVEL_NEWS_STORY") or bool(
                result.get("published_article_id")
            )

            if success:
                run_res = {
                    "success": True,
                    "status": "PUBLISHED",
                    "article_id": result.get("published_article_id"),
                    "title": result.get("article", {}).get("title"),
                    "jurisdiction": result.get("topic", {}).get("jurisdiction"),
                    "article_type": article_type,
                    "score": result.get("evaluation", {}).get("overall_score"),
                    "time": datetime.utcnow().isoformat(),
                }

                def _mark_success(s: Dict[str, Any]) -> None:
                    s["successful_runs"] = int(s.get("successful_runs") or 0) + 1
                    s["last_run_result"] = run_res
            else:
                run_res = {
                    "success": False,
                    "status": status or "FAILED",
                    "time": datetime.utcnow().isoformat(),
                }

                def _mark_fail(s: Dict[str, Any]) -> None:
                    s["failed_runs"] = int(s.get("failed_runs") or 0) + 1
                    s["last_run_result"] = run_res

                self._mutate_state(_mark_fail)
                return run_res

            self._mutate_state(_mark_success)
            return run_res
        except Exception as e:
            err_res = {
                "success": False,
                "error": str(e),
                "time": datetime.utcnow().isoformat(),
            }

            def _mark_error(s: Dict[str, Any]) -> None:
                s["failed_runs"] = int(s.get("failed_runs") or 0) + 1
                s["last_run_result"] = err_res

            self._mutate_state(_mark_error)
            logger.error(f"[Automation] Cycle failed: {e}")
            return err_res

    async def start(self, interval_seconds: int = 300, daily_target: int = 200) -> bool:
        global _scheduler_task, _stop_event
        current = self._read_state()
        if current.get("is_running") and _pid_is_alive(current.get("owner_pid")):
            return True

        my_pid = os.getpid()

        def _activate(s: Dict[str, Any]) -> None:
            s["interval_seconds"] = interval_seconds
            s["daily_target"] = daily_target
            s["is_running"] = True
            s["owner_pid"] = my_pid
            s["next_run_at"] = datetime.utcnow().isoformat()

        self._mutate_state(_activate)
        _stop_event.clear()

        if _scheduler_task and not _scheduler_task.done():
            return True

        async def _worker():
            logger.info(
                f"Verdicts AI Autonomous Publisher Engine started on PID {my_pid} (interval: {interval_seconds}s)."
            )
            try:
                while not _stop_event.is_set():
                    st = self._read_state()
                    if not st.get("is_running") or st.get("owner_pid") != my_pid:
                        break

                    target = int(st.get("daily_target") or daily_target)
                    interval = int(st.get("interval_seconds") or interval_seconds)
                    today_count = self.get_articles_today_count(st.get("last_reset_at"))
                    if today_count < target:
                        await self.execute_single_autonomous_iteration()
                    else:
                        logger.info(f"[Automation] Daily target of {target} reached for today. Idling.")

                    # Re-check in case another worker received /stop while iteration was running
                    st_after = self._read_state()
                    if not st_after.get("is_running") or st_after.get("owner_pid") != my_pid:
                        break

                    next_dt = (datetime.utcnow() + timedelta(seconds=interval)).isoformat()
                    self._mutate_state(lambda s: s.__setitem__("next_run_at", next_dt))

                    elapsed = 0
                    while elapsed < interval and not _stop_event.is_set():
                        step = min(2, interval - elapsed)
                        try:
                            await asyncio.wait_for(_stop_event.wait(), timeout=step)
                        except asyncio.TimeoutError:
                            pass
                        elapsed += step
                        live_st = self._read_state()
                        if not live_st.get("is_running") or live_st.get("owner_pid") != my_pid:
                            return
            except asyncio.CancelledError:
                pass
            finally:
                def _cleanup_if_owner(s: Dict[str, Any]) -> None:
                    if s.get("owner_pid") == my_pid:
                        s["is_running"] = False
                        s["owner_pid"] = None
                        s["next_run_at"] = None

                self._mutate_state(_cleanup_if_owner)

        _scheduler_task = asyncio.create_task(_worker())
        return True

    async def stop(self) -> bool:
        global _scheduler_task, _stop_event
        _stop_event.set()
        if _scheduler_task and not _scheduler_task.done():
            _scheduler_task.cancel()
        _scheduler_task = None

        def _deactivate(s: Dict[str, Any]) -> None:
            s["is_running"] = False
            s["owner_pid"] = None
            s["next_run_at"] = None

        self._mutate_state(_deactivate)
        logger.info("Verdicts AI Autonomous Publisher Engine stopped.")
        return True


automation_manager = AutomationManager()
