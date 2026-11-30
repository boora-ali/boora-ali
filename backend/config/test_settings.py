import os

os.environ.setdefault(
    "MEDIA_ENCRYPTION_KEY", "test-media-encryption-key-not-for-production"
)

from .settings import *  # noqa: F403

USE_VERSITYGW = False
GOOGLE_OAUTH_CLIENT_ID = "test-google-oauth-client-id"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

# Vector (pgvector) tests need Postgres: TEST_POSTGRES=1 + POSTGRES_* env.
# pytest-django creates/destroys a separate test_<db> database.
if os.environ.get("TEST_POSTGRES") == "1":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("POSTGRES_DB", "bora_ali"),
            "USER": os.environ.get("POSTGRES_USER", "postgres"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
            "HOST": os.environ.get("POSTGRES_HOST", "localhost"),
            "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        }
    }

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
SECURE_SSL_REDIRECT = False
CELERY_TASK_ALWAYS_EAGER = True

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.dummy.DummyCache",
    }
}
