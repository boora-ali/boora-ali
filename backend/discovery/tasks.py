from celery import shared_task

from discovery.overture.importer import run_import


@shared_task(soft_time_limit=30 * 60, time_limit=40 * 60)
def import_overture_places(release: str | None = None, force: bool = False) -> str:
    """Weekly: import the latest Overture release if it is new (runs on queue 'overture')."""
    return run_import(release=release, force=force).status
