from django.contrib.postgres.indexes import GinIndex
from django.db import models
from pgvector.django import HalfVectorField

from discovery.embedding.model import DIM
from discovery.overture.categories import decode_categories
from discovery.sources.base import Candidate


class OverturePlace(models.Model):
    """Discovery-relevant Overture place (Brazil). Replaced wholesale on each import."""

    CANONICAL_INDEX_NAMES = ("ovp_lat_lng_idx", "ovp_name_trgm_idx")

    gers_id = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=300)
    name_normalized = models.CharField(max_length=300)
    lat = models.FloatField()
    lng = models.FloatField()
    overture_category = models.CharField(max_length=100, blank=True)
    basic_category = models.CharField(max_length=100, blank=True)
    # Geoapify-vocabulary categories encoded as "|a|b|" (see overture.categories).
    categories = models.TextField(blank=True)
    address = models.CharField(max_length=300, blank=True)
    locality = models.CharField(max_length=120, blank=True)
    region = models.CharField(max_length=60, blank=True)
    phone = models.CharField(max_length=60, blank=True)
    website = models.CharField(max_length=500, blank=True)
    confidence = models.FloatField()
    release = models.CharField(max_length=32)
    # text_hash(place_embedding_text(...)): re-embed when it changes.
    embed_hash = models.CharField(max_length=16, blank=True)

    class Meta:
        db_table = "discovery_overture_place"
        indexes = [
            models.Index(fields=["lat", "lng"], name="ovp_lat_lng_idx"),
            GinIndex(
                fields=["name_normalized"],
                name="ovp_name_trgm_idx",
                opclasses=["gin_trgm_ops"],
            ),
        ]

    def __str__(self) -> str:
        return self.name

    def to_candidate(self) -> Candidate:
        return Candidate(
            external_source="overture",
            external_id=self.gers_id,
            name=self.name,
            lat=self.lat,
            lng=self.lng,
            address=self.address,
            categories=decode_categories(self.categories),
            opening_hours=None,
            raw_category=self.overture_category,
        )


class OvertureImport(models.Model):
    class Status(models.TextChoices):
        RUNNING = "running", "running"
        SUCCESS = "success", "success"
        FAILED = "failed", "failed"
        SKIPPED = "skipped", "skipped"

    release = models.CharField(max_length=32)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.RUNNING
    )
    row_count = models.IntegerField(null=True, blank=True)
    full = models.BooleanField(default=True)
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    error = models.TextField(blank=True)

    class Meta:
        db_table = "discovery_overture_import"
        ordering = ("-started_at",)

    def __str__(self) -> str:
        return f"{self.release} ({self.status})"


class OvertureEmbedding(models.Model):
    """Semantic vector per Overture place. Kept apart from OverturePlace, which
    is replaced wholesale every week; rows here change only when needed."""

    gers_id = models.CharField(max_length=64, primary_key=True)
    text_hash = models.CharField(max_length=16)
    model = models.CharField(max_length=100)
    embedding = HalfVectorField(dimensions=DIM)

    class Meta:
        db_table = "discovery_overture_embedding"

    def __str__(self) -> str:
        return self.gers_id
