from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Bano
import math
from django.shortcuts import render

# Función para calcular distancia
def distancia_km(lat1, lon1, lat2, lon2):
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2 +
        math.cos(math.radians(lat1)) *
        math.cos(math.radians(lat2)) *
        math.sin(dlon / 2) ** 2
    )
    return 2 * R * math.asin(math.sqrt(a))

# API: Obtener baños cercanos
@api_view(['GET'])
def banos_cercanos(request):
    lat = request.GET.get('lat')
    lng = request.GET.get('lng')
    
    if not lat or not lng:
        return Response({"error": "Se requieren parámetros lat y lng"}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        lat = float(lat)
        lng = float(lng)
        radio = float(request.GET.get('radio', 5))  # Radio por defecto 5km
    except ValueError:
        return Response({"error": "lat, lng y radio deben ser números válidos"}, status=status.HTTP_400_BAD_REQUEST)
    
    banos = Bano.objects.all()
    resultado = []
    
    for bano in banos:
        try:
            dist = distancia_km(lat, lng, bano.lat, bano.lng)
            if dist <= radio:
                resultado.append({
                    'id': bano.id,
                    'nombre': bano.nombre or 'Sin nombre',
                    'direccion': bano.direccion or '',
                    'lat': bano.lat,
                    'lng': bano.lng,
                    'precio': float(bano.precio) if bano.precio else 0,
                    'limpieza': bano.limpieza or 3,
                    'accesible': bano.accesible or False,
                    'horario': bano.horario or '',
                    'comentario': bano.comentario or '',
                    'distancia': round(dist, 2),
                    'fecha_creacion': bano.fecha_creacion.strftime("%d/%m/%Y") if bano.fecha_creacion else '',
                    'fecha_actualizacion': bano.fecha_actualizacion.strftime("%d/%m/%Y") if bano.fecha_actualizacion else ''
                })
        except:
            continue
    
    # Ordenar por distancia
    resultado.sort(key=lambda x: x['distancia'])
    
    return Response({
        "success": True,
        "banos": resultado,
        "total": len(resultado),
        "radio_km": radio,
        "centro": {"lat": lat, "lng": lng}
    })

# API: Agregar nuevo baño
@api_view(['POST'])
def agregar_bano(request):
    try:
        data = request.data
        
        # Validaciones
        if not data.get('nombre'):
            return Response({"success": False, "error": "El nombre es requerido"}, status=status.HTTP_400_BAD_REQUEST)
        
        if not data.get('lat') or not data.get('lng'):
            return Response({"success": False, "error": "Las coordenadas son requeridas"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Validar limpieza
        try:
            limpieza = int(data.get('limpieza', 3))
            if limpieza < 1 or limpieza > 5:
                limpieza = 3
        except:
            limpieza = 3
        
        # Validar precio
        try:
            precio = float(data.get('precio', 0))
            if precio < 0:
                precio = 0
        except:
            precio = 0
        
        # Crear baño
        bano = Bano.objects.create(
            nombre=data.get('nombre', '').strip(),
            direccion=data.get('direccion', '').strip(),
            precio=precio,
            limpieza=limpieza,
            accesible=data.get('accesible', False),
            comentario=data.get('comentario', '').strip(),
            horario=data.get('horario', '').strip(),
            lat=float(data.get('lat')),
            lng=float(data.get('lng'))
        )
        
        return Response({
            "success": True,
            "id": bano.id,
            "message": "Baño registrado exitosamente",
            "bano": {
                "id": bano.id,
                "nombre": bano.nombre,
                "lat": bano.lat,
                "lng": bano.lng,
                "precio": float(bano.precio),
                "limpieza": bano.limpieza
            }
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        return Response({"success": False, "error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# Vista para el mapa
def mapa(request):
    return render(request, 'mapa.html')