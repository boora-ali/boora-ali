from django.urls import path

from discovery.views import (
    DiscoveryConfigView,
    DiscoverySaveView,
    DiscoverySearchView,
    DiscoveryView,
)

urlpatterns = [
    path("", DiscoveryView.as_view(), name="discovery-list"),
    path("config/", DiscoveryConfigView.as_view(), name="discovery-config"),
    path("search/", DiscoverySearchView.as_view(), name="discovery-search"),
    path("save/", DiscoverySaveView.as_view(), name="discovery-save"),
]
