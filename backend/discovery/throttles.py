from core.throttles import CachedScopedRateThrottle


class DiscoveryRateThrottle(CachedScopedRateThrottle):
    scope = "discovery"


class DiscoverySearchRateThrottle(CachedScopedRateThrottle):
    scope = "discovery_search"
