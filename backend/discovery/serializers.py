from rest_framework import serializers


class SaveDiscoveredPlaceSerializer(serializers.Serializer):
    external_source = serializers.CharField(max_length=32)
    external_id = serializers.CharField(max_length=255)
