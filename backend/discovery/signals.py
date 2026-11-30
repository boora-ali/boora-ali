from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from discovery.taste import invalidate_taste_profile
from places.models import Place, PlaceCategory, Visit, VisitItem


@receiver([post_save, post_delete], sender=Place)
def _invalidate_on_place_change(sender, instance, **kwargs):
    if instance.user_id:
        invalidate_taste_profile(instance.user_id)


@receiver([post_save, post_delete], sender=Visit)
def _invalidate_on_visit_change(sender, instance, **kwargs):
    if instance.place_id:
        user_id = (
            Place.objects.filter(pk=instance.place_id)
            .values_list("user_id", flat=True)
            .first()
        )
        if user_id:
            invalidate_taste_profile(user_id)


@receiver([post_save, post_delete], sender=VisitItem)
def _invalidate_on_visit_item_change(sender, instance, **kwargs):
    if instance.visit_id:
        user_id = (
            Visit.objects.filter(pk=instance.visit_id)
            .values_list("place__user_id", flat=True)
            .first()
        )
        if user_id:
            invalidate_taste_profile(user_id)


@receiver([post_save, post_delete], sender=PlaceCategory)
def _invalidate_on_place_category_change(sender, instance, **kwargs):
    if instance.place_id:
        user_id = (
            Place.objects.filter(pk=instance.place_id)
            .values_list("user_id", flat=True)
            .first()
        )
        if user_id:
            invalidate_taste_profile(user_id)
