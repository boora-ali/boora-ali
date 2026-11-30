from __future__ import annotations

OVERTURE_IMPORT_TASK_NAME = "Importar lugares Overture"
OVERTURE_IMPORT_TASK_PATH = "discovery.tasks.import_overture_places"
# Sunday 04:00 (project TZ), after the 02h/03h nightly jobs.
OVERTURE_IMPORT_CRONTAB = {
    "minute": "0",
    "hour": "4",
    "day_of_week": "0",
    "day_of_month": "*",
    "month_of_year": "*",
}


def _beat_models(apps=None):
    if apps is None:
        from django_celery_beat.models import CrontabSchedule, PeriodicTask

        return CrontabSchedule, PeriodicTask

    return (
        apps.get_model("django_celery_beat", "CrontabSchedule"),
        apps.get_model("django_celery_beat", "PeriodicTask"),
    )


def ensure_overture_import_schedule(apps=None):
    """Cria ou atualiza o beat semanal de import do Overture."""

    crontab_schedule, periodic_task = _beat_models(apps)
    crontab, _created = crontab_schedule.objects.get_or_create(
        **OVERTURE_IMPORT_CRONTAB
    )
    return periodic_task.objects.update_or_create(
        name=OVERTURE_IMPORT_TASK_NAME,
        defaults={
            "task": OVERTURE_IMPORT_TASK_PATH,
            "crontab": crontab,
            "enabled": True,
            "queue": "overture",
            "description": (
                "Importa a release mais nova do Overture places (Brasil) para a "
                "descoberta; sai em segundos quando não há release nova."
            ),
        },
    )


def remove_overture_import_schedule(apps=None):
    _, periodic_task = _beat_models(apps)
    deleted, _details = periodic_task.objects.filter(
        name=OVERTURE_IMPORT_TASK_NAME,
        task=OVERTURE_IMPORT_TASK_PATH,
    ).delete()
    return deleted
