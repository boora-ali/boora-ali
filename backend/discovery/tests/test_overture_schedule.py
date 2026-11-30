import pytest
from django.conf import settings
from django_celery_beat.models import PeriodicTask

from core.beat import sync_all_beat_tasks
from discovery.beat import (
    OVERTURE_IMPORT_TASK_NAME,
    OVERTURE_IMPORT_TASK_PATH,
    ensure_overture_import_schedule,
    remove_overture_import_schedule,
)


@pytest.mark.django_db
def test_ensure_creates_sunday_4am_crontab():
    task, created = ensure_overture_import_schedule()
    assert created is True
    assert task.name == OVERTURE_IMPORT_TASK_NAME == "Importar lugares Overture"
    assert (
        task.task
        == OVERTURE_IMPORT_TASK_PATH
        == "discovery.tasks.import_overture_places"
    )
    assert task.enabled is True
    assert (task.crontab.minute, task.crontab.hour, task.crontab.day_of_week) == (
        "0",
        "4",
        "0",
    )
    # idempotent
    _, created_again = ensure_overture_import_schedule()
    assert created_again is False


@pytest.mark.django_db
def test_remove_schedule():
    ensure_overture_import_schedule()
    assert remove_overture_import_schedule() == 1
    assert not PeriodicTask.objects.filter(name=OVERTURE_IMPORT_TASK_NAME).exists()


@pytest.mark.django_db
def test_sync_all_includes_overture():
    names = {task.name for task, _ in sync_all_beat_tasks()}
    assert OVERTURE_IMPORT_TASK_NAME in names


def test_task_routed_to_overture_queue():
    route = settings.CELERY_TASK_ROUTES["discovery.tasks.import_overture_places"]
    assert route == {"queue": "overture"}


def test_embed_task_routed_to_overture_queue():
    route = settings.CELERY_TASK_ROUTES["discovery.tasks.embed_overture_places"]
    assert route == {"queue": "overture"}
