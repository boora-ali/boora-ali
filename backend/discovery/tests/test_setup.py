from django.apps import apps
from django.conf import settings


def test_discovery_app_is_installed():
    assert apps.is_installed("discovery")


def test_discovery_throttle_scopes_exist():
    rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    assert "discovery" in rates
    assert "discovery_search" in rates
    assert rates["discovery"] == "60/day"
    assert rates["discovery_search"] == "120/day"


def test_discovery_settings_exist():
    assert hasattr(settings, "GEOAPIFY_API_KEY")
    assert hasattr(settings, "DISCOVERY_ENABLED")
    assert hasattr(settings, "DISCOVERY_DAILY_CREDIT_BUDGET")
    assert settings.DISCOVERY_DAILY_CREDIT_BUDGET > 0
