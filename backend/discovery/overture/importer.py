"""Weekly Overture import: release check → lock → extract → sanity → load."""

from __future__ import annotations

import logging
import tempfile
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

from discovery.models import OvertureImport
from discovery.overture.extract import (
    OvertureExtractError,
    extract_places,
    latest_release,
)
from discovery.overture.load import load_release
from discovery.sources.base import BBox

logger = logging.getLogger(__name__)

IMPORT_LOCK_KEY = "disc:overture:import-lock"
# Longer than the task's hard time_limit (40 min); a dead run frees it soon.
IMPORT_LOCK_TTL_SECONDS = 45 * 60
SANITY_MIN_RATIO = 0.8


def _default_source_glob(release: str) -> str | None:
    """None → read the release from the public S3 bucket."""
    return None


def _finish(rec: OvertureImport, status: str, **fields) -> OvertureImport:
    rec.status = status
    rec.finished_at = timezone.now()
    for key, value in fields.items():
        setattr(rec, key, value)
    rec.save()
    return rec


def _reap_stale_runs(exclude_pk: int) -> None:
    """A run killed by OOM/hard limit stays 'running': fail it and free its lock."""
    cutoff = timezone.now() - timedelta(seconds=IMPORT_LOCK_TTL_SECONDS)
    stale = OvertureImport.objects.filter(
        status=OvertureImport.Status.RUNNING, started_at__lt=cutoff
    ).exclude(pk=exclude_pk)
    if stale.update(
        status=OvertureImport.Status.FAILED,
        finished_at=timezone.now(),
        error="stale: worker died before finishing",
    ):
        try:
            cache.delete(IMPORT_LOCK_KEY)
        except Exception:  # noqa: BLE001 — lock acquisition below reports cache errors
            logger.warning("could not free stale overture import lock")


def _trigger_embedding(release: str) -> None:
    """Queue semantic vectors for the new release; never fails the import."""
    if not getattr(settings, "DISCOVERY_SEMANTIC_ENABLED", False):
        return
    try:
        from discovery.tasks import embed_overture_places

        embed_overture_places.apply_async(queue="overture")
    except Exception:  # noqa: BLE001 — run `manage.py embed_overture` later
        logger.exception("overture %s: could not queue embedding", release)


def _last_full_success() -> OvertureImport | None:
    return (
        OvertureImport.objects.filter(status=OvertureImport.Status.SUCCESS, full=True)
        .order_by("-finished_at", "-started_at")
        .first()
    )


def run_import(
    *,
    release: str | None = None,
    force: bool = False,
    bbox: BBox | None = None,
    source_glob: str | None = None,
    allow_partial: bool = False,
) -> OvertureImport:
    full = bbox is None
    if release is None:
        try:
            release = latest_release()
        except OvertureExtractError as exc:
            rec = OvertureImport.objects.create(release="unknown", full=full)
            return _finish(rec, OvertureImport.Status.FAILED, error=str(exc)[:2000])
    rec = OvertureImport.objects.create(release=release, full=full)
    _reap_stale_runs(exclude_pk=rec.pk)

    if not full and not allow_partial:
        # load_release replaces the whole table: a bbox run would wipe Brazil.
        return _finish(
            rec,
            OvertureImport.Status.FAILED,
            error="partial (bbox) import replaces the whole table; "
            "pass allow_partial=True (--partial) only on dev",
        )

    # Skip only when the table currently holds this release in full: the most
    # recent successful load must be a full load of the same release.
    last_ok = (
        OvertureImport.objects.filter(status=OvertureImport.Status.SUCCESS)
        .order_by("-finished_at", "-started_at")
        .first()
    )
    already = last_ok is not None and last_ok.full and last_ok.release == release
    if already and full and not force:
        return _finish(rec, OvertureImport.Status.SKIPPED, error="already imported")

    try:
        acquired = cache.add(IMPORT_LOCK_KEY, 1, timeout=IMPORT_LOCK_TTL_SECONDS)
    except Exception as exc:  # noqa: BLE001 — cache down: fail, never stay "running"
        logger.exception("overture import %s: cannot take lock", release)
        return _finish(rec, OvertureImport.Status.FAILED, error=f"lock: {exc}")
    if not acquired:
        return _finish(rec, OvertureImport.Status.SKIPPED, error="locked")

    try:
        previous = _last_full_success()
        src = source_glob if source_glob is not None else _default_source_glob(release)
        with tempfile.TemporaryDirectory(prefix="overture-") as tmp:
            out = Path(tmp) / "places.parquet"
            extract_kwargs = {"source_glob": src, "temp_dir": Path(tmp)}
            if bbox is not None:
                extract_kwargs["bbox"] = bbox
            count = extract_places(release, out, **extract_kwargs)

            if full and previous and previous.row_count:
                floor = int(previous.row_count * SANITY_MIN_RATIO)
                if count < floor:
                    return _finish(
                        rec,
                        OvertureImport.Status.FAILED,
                        row_count=count,
                        error=(
                            f"sanity: {count} rows < {floor} "
                            f"(80% of {previous.row_count} from {previous.release})"
                        ),
                    )

            loaded = load_release(out, release)
        logger.info("overture import %s: %s rows (full=%s)", release, loaded, full)
        _finish(rec, OvertureImport.Status.SUCCESS, row_count=loaded)
        _trigger_embedding(release)
        return rec
    except Exception as exc:  # noqa: BLE001 — any failure keeps the live table
        logger.exception("overture import %s failed", release)
        return _finish(rec, OvertureImport.Status.FAILED, error=str(exc)[:2000])
    finally:
        cache.delete(IMPORT_LOCK_KEY)
