from celery import shared_task

from discovery.overture.embed import EMBED_BATCH_SIZE
from discovery.overture.importer import run_import


@shared_task(soft_time_limit=30 * 60, time_limit=40 * 60)
def import_overture_places(release: str | None = None, force: bool = False) -> str:
    """Weekly: import the latest Overture release if it is new (runs on queue 'overture')."""
    return run_import(release=release, force=force).status


@shared_task(soft_time_limit=30 * 60, time_limit=40 * 60)
def embed_overture_places() -> int:
    """Embed the next batch of places; re-enqueue until done, then prune orphans."""
    from discovery.overture.embed import embed_batch, prune_orphans

    done = embed_batch(limit=EMBED_BATCH_SIZE)
    if done >= EMBED_BATCH_SIZE:
        embed_overture_places.apply_async(queue="overture")
    else:
        prune_orphans()
    return done
