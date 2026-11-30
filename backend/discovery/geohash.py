_BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def encode_geohash(lat: float, lng: float, precision: int = 6) -> str:
    """Encode (lat, lng) into a base32 geohash string of given precision."""
    lat_min, lat_max = -90.0, 90.0
    lng_min, lng_max = -180.0, 180.0
    bits = 0
    bit_count = 0
    is_lng = True
    chars: list[str] = []

    while len(chars) < precision:
        if is_lng:
            mid = (lng_min + lng_max) / 2
            if lng >= mid:
                bits = (bits << 1) | 1
                lng_min = mid
            else:
                bits = bits << 1
                lng_max = mid
        else:
            mid = (lat_min + lat_max) / 2
            if lat >= mid:
                bits = (bits << 1) | 1
                lat_min = mid
            else:
                bits = bits << 1
                lat_max = mid

        is_lng = not is_lng
        bit_count += 1
        if bit_count == 5:
            chars.append(_BASE32[bits])
            bits = 0
            bit_count = 0

    return "".join(chars)
