"""
Verdicts AI - Autonomous Scheduler & Automation Manager Service.
Persists automation state in PostgreSQL (system_settings) so multi-worker Uvicorn/Gunicorn
deployments share identical live status, enforce single-leader execution, and automatically
keep Autopilot ON across CI/CD deploys and server restarts.
"""

import asyncio
from datetime import datetime, date, timedelta, timezone
import json
import os
from typing import Optional, Dict, Any, Callable
from app.config import get_settings
from app.database.session import SessionLocal
from app.database.models import VerdictArticle, SystemSetting
from app.utils.logging import logger

AUTOMATION_STATE_KEY = "automation_state"
IST = timezone(timedelta(hours=5, minutes=30))
_scheduler_task: Optional[asyncio.Task] = None
_stop_event: Optional[asyncio.Event] = None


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
    settings = get_settings()
    return {
        "is_running": bool(settings.AUTO_START_AUTOMATION),
        "interval_seconds": 300,
        "daily_target": settings.DAILY_ARTICLE_LIMIT,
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
        dt = datetime.fromisoformat(str(val).replace("Z", "+00:00"))
        if dt.tzinfo is not None:
            return dt.astimezone(timezone.utc).replace(tzinfo=None)
        return dt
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
        except Exception as e:
            logger.warning(f"[Automation] Error reading shared state: {e}")
        finally:
            db.close()
        return state

    def _mutate_state(self, mutator: Callable[[Dict[str, Any]], Any]) -> Dict[str, Any]:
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
            now_ist = datetime.now(IST)
            today_start_ist_utc = (
                datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST)
                .astimezone(timezone.utc)
                .replace(tzinfo=None)
            )
            last_reset = _parse_iso(last_reset_iso) or today_start_ist_utc
            effective_start = max(today_start_ist_utc, last_reset)
            return db.query(VerdictArticle).filter(VerdictArticle.created_at >= effective_start).count()
        except Exception as e:
            logger.warning(f"Error checking today's articles: {e}")
            return 0
        finally:
            db.close()

    def reset_counter(self) -> Dict[str, Any]:
        """Manually resets the 24-hour daily articles counter across all workers."""
        now_iso = datetime.now(timezone.utc).isoformat()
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
        quota_reached = daily_target > 0 and articles_today >= daily_target

        seconds_until = 0
        if is_running and not quota_reached and next_run_dt:
            delta = (next_run_dt - datetime.utcnow()).total_seconds()
            seconds_until = max(0, int(delta))

        now_ist = datetime.now(IST)
        midnight_ist = (now_ist + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        seconds_until_reset = int((midnight_ist - now_ist).total_seconds())

        return {
            "is_running": is_running,
            "interval_seconds": interval_seconds,
            "interval_minutes": round(interval_seconds / 60, 2),
            "daily_target": daily_target,
            "articles_generated_today": articles_today,
            "quota_reached": quota_reached,
            "progress_percent": min(100.0, progress),
            "seconds_until_next_run": seconds_until,
            "seconds_until_reset": seconds_until_reset,
            "current_cycle_date": now_ist.date().isoformat(),
            "total_runs": int(state.get("total_runs") or 0),
            "successful_runs": int(state.get("successful_runs") or 0),
            "failed_runs": int(state.get("failed_runs") or 0),
            "last_run_at": state.get("last_run_at"),
            "next_run_at": None if quota_reached else state.get("next_run_at"),
            "last_reset_at": state.get("last_reset_at"),
            "last_run_result": state.get("last_run_result"),
        }

    async def execute_single_autonomous_iteration(self) -> Dict[str, Any]:
        """Rotate Indian state coverage alongside worldwide searches."""
        from app.services.india_news import search_slot
        from app.graph.workflow import run_verdict_pipeline

        slot = None

        def _mark_start(s: Dict[str, Any]) -> None:
            nonlocal slot
            s["total_runs"] = int(s.get("total_runs") or 0) + 1
            slot = search_slot(s["total_runs"], s)
            s["last_run_at"] = datetime.now(timezone.utc).isoformat()

        state = self._mutate_state(_mark_start)
        run_num = int(state.get("total_runs") or 1)
        article_type = "LEGAL_NEWS" if (run_num % 2 == 0) else "VERDICT_BRIEF"

        try:
            logger.info(f"[Automation] Dispatching autonomous run #{run_num}: type={article_type}")
            from app.services.desk_report import cycle_selection
            category, subtopic = cycle_selection(run_num)
            result = await run_verdict_pipeline(article_type=article_type, target_category=category, target_subtopic=subtopic, india_slot=slot)
            status = result.get("status")

            if status == "DUPLICATE_REJECTED":
                fallback_type = "LEGAL_NEWS" if article_type == "VERDICT_BRIEF" else "VERDICT_BRIEF"
                logger.info(
                    f"[Automation] {article_type} returned DUPLICATE_REJECTED -> switching to {fallback_type} in same cycle."
                )
                article_type = fallback_type
                result = await run_verdict_pipeline(article_type=fallback_type, target_category=category, target_subtopic=subtopic, india_slot=slot)
                status = result.get("status")

            success = status == "SUCCESS" and bool(result.get("published_article_id"))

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

    def _spawn_worker_task(self, my_pid: int, interval_seconds: int, daily_target: int, initial_delay: int = 0) -> None:
        global _scheduler_task, _stop_event
        stop_ev = asyncio.Event()
        _stop_event = stop_ev

        if _scheduler_task and not _scheduler_task.done():
            return

        async def _sleep_checking_state(total_wait: int) -> bool:
            """Sleeps up to total_wait seconds in 2s increments; returns False if stopped or preempted."""
            elapsed = 0
            while elapsed < total_wait and not stop_ev.is_set():
                step = min(2, total_wait - elapsed)
                try:
                    await asyncio.wait_for(stop_ev.wait(), timeout=step)
                except asyncio.TimeoutError:
                    pass
                elapsed += step
                live_st = self._read_state()
                if not live_st.get("is_running") or live_st.get("owner_pid") != my_pid:
                    return False
            return not stop_ev.is_set()

        async def _worker():
            logger.info(
                f"Verdicts AI Autonomous Publisher Engine active on PID {my_pid} "
                f"(interval: {interval_seconds}s, initial_delay: {initial_delay}s)."
            )
            try:
                if initial_delay > 0:
                    if not await _sleep_checking_state(initial_delay):
                        return

                while not stop_ev.is_set():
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

                    st_after = self._read_state()
                    if not st_after.get("is_running") or st_after.get("owner_pid") != my_pid:
                        break

                    next_dt = (datetime.now(timezone.utc) + timedelta(seconds=interval)).isoformat()
                    self._mutate_state(lambda s: s.__setitem__("next_run_at", next_dt))

                    if not await _sleep_checking_state(interval):
                        return
            except asyncio.CancelledError:
                pass
            finally:
                # Release worker ownership on exit/restart WITHOUT turning off desired is_running state
                def _release_owner(s: Dict[str, Any]) -> None:
                    if s.get("owner_pid") == my_pid:
                        s["owner_pid"] = None

                self._mutate_state(_release_owner)

        _scheduler_task = asyncio.create_task(_worker())

    async def ensure_running_on_startup(self) -> bool:
        """
        Called during FastAPI lifespan startup by every worker.
        Ensures exactly ONE worker resumes Autopilot if it is enabled/running in DB,
        so CI/CD deploys and service restarts never leave Autopilot stopped.
        """
        settings = get_settings()
        if settings.APP_ENV == "testing":
            return False

        my_pid = os.getpid()
        claimed = {"won": False, "interval": 300, "target": settings.DAILY_ARTICLE_LIMIT, "delay": 10}

        def _try_claim(s: Dict[str, Any]) -> None:
            if settings.AUTO_START_AUTOMATION and not s.get("manual_pause"):
                s["is_running"] = True
            if not s.get("is_running"):
                return
            owner = s.get("owner_pid")
            if owner:
                if owner == my_pid:
                    if _scheduler_task and not _scheduler_task.done():
                        return
                elif _pid_is_alive(owner):
                    return

            interval = int(s.get("interval_seconds") or 300)
            target = int(s.get("daily_target") or settings.DAILY_ARTICLE_LIMIT)
            next_dt = _parse_iso(s.get("next_run_at"))
            remaining = int((next_dt - datetime.utcnow()).total_seconds()) if next_dt else 10
            delay = max(10, min(interval, remaining))
            s["owner_pid"] = my_pid
            s["next_run_at"] = (datetime.now(timezone.utc) + timedelta(seconds=delay)).isoformat()
            claimed["won"] = True
            claimed["interval"] = interval
            claimed["target"] = target
            claimed["delay"] = delay

        self._mutate_state(_try_claim)
        if claimed["won"]:
            self._spawn_worker_task(
                my_pid=my_pid,
                interval_seconds=claimed["interval"],
                daily_target=claimed["target"],
                initial_delay=claimed["delay"],
            )
            return True
        return False

    async def release_leadership_on_shutdown(self) -> None:
        """Stops local worker task during server restart while preserving persistent is_running state."""
        global _scheduler_task, _stop_event
        if _stop_event is not None:
            _stop_event.set()
        if _scheduler_task and not _scheduler_task.done():
            _scheduler_task.cancel()
            try:
                await _scheduler_task
            except asyncio.CancelledError:
                pass
        _scheduler_task = None
        _stop_event = None
        my_pid = os.getpid()

        def _release_only(s: Dict[str, Any]) -> None:
            if s.get("owner_pid") == my_pid:
                s["owner_pid"] = None

        self._mutate_state(_release_only)

    async def start(self, interval_seconds: int = 300, daily_target: int = 200) -> bool:
        my_pid = os.getpid()
        state_holder = {"already_live": False}

        def _activate(s: Dict[str, Any]) -> None:
            owner = s.get("owner_pid")
            if s.get("is_running") and owner and _pid_is_alive(owner):
                if owner == my_pid and _scheduler_task and not _scheduler_task.done():
                    state_holder["already_live"] = True
                    return
                if owner != my_pid:
                    state_holder["already_live"] = True
                    return
            s["interval_seconds"] = interval_seconds
            s["daily_target"] = daily_target
            s["is_running"] = True
            s["manual_pause"] = False
            s["owner_pid"] = my_pid
            s["next_run_at"] = datetime.now(timezone.utc).isoformat()

        self._mutate_state(_activate)
        if state_holder["already_live"]:
            return True

        self._spawn_worker_task(
            my_pid=my_pid,
            interval_seconds=interval_seconds,
            daily_target=daily_target,
            initial_delay=0,
        )
        return True

    async def stop(self) -> bool:
        global _scheduler_task, _stop_event
        if _stop_event is not None:
            _stop_event.set()
        if _scheduler_task and not _scheduler_task.done():
            _scheduler_task.cancel()
        _scheduler_task = None
        _stop_event = None

        def _deactivate(s: Dict[str, Any]) -> None:
            s["is_running"] = False
            s["manual_pause"] = True
            s["owner_pid"] = None
            s["next_run_at"] = None

        self._mutate_state(_deactivate)
        logger.info("Verdicts AI Autonomous Publisher Engine stopped.")
        return True


automation_manager = AutomationManager()
