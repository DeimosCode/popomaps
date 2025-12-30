from rest_framework import serializers
from ..models import Bano

class BanoSerializer(serializers.ModelSerializer):
    distancia = serializers.SerializerMethodField()
    
    class Meta:
        model = Bano
        fields = [
            'id',
            'nombre',
            'direccion',
            'lat',
            'lng',
            'precio',
            'limpieza',
            'accesible',
            'horario',
            'comentario',
            'fecha_creacion',
            'fecha_actualizacion',
            'distancia'  # Campo calculado
        ]
        read_only_fields = ['fecha_creacion', 'fecha_actualizacion', 'distancia']
    
    def get_distancia(self, obj):
        # Para calcular distancia, necesitarías las coordenadas del centro
        # Esto se hará mejor en la vista
        request = self.context.get('request')
        if request and request.GET.get('lat') and request.GET.get('lng'):
            try:
                import math
                lat_centro = float(request.GET.get('lat'))
                lng_centro = float(request.GET.get('lng'))
                
                # Cálculo de distancia
                R = 6371  # Radio de la Tierra en km
                dlat = math.radians(obj.lat - lat_centro)
                dlon = math.radians(obj.lng - lng_centro)
                a = (
                    math.sin(dlat / 2) ** 2 +
                    math.cos(math.radians(lat_centro)) *
                    math.cos(math.radians(obj.lat)) *
                    math.sin(dlon / 2) ** 2
                )
                distancia_km = 2 * R * math.asin(math.sqrt(a))
                return round(distancia_km, 2)
            except:
                return None
        return None