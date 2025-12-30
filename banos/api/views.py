# banos/api/views.py

from rest_framework.views import APIView
from rest_framework.response import Response
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from banos.models import Bano
import math
import json

# --------------------------------------------------
# Función para calcular distancia entre coordenadas
# --------------------------------------------------
def distancia_km(lat1, lon1, lat2, lon2):
    R = 6371  # Radio de la Tierra en km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2 +
        math.cos(math.radians(lat1)) *
        math.cos(math.radians(lat2)) *
        math.sin(dlon / 2) ** 2
    )
    return 2 * R * math.asin(math.sqrt(a))


# ---------------------------------------------
# API: Obtener baños cercanos (VERSIÓN COMPLETA)
# ---------------------------------------------
class BanosCercanos(APIView):
    def get(self, request):
        lat = request.GET.get('lat')
        lng = request.GET.get('lng')
        if lat is None or lng is None:
            return Response({"error": "Faltan parámetros lat/lng"}, status=400)

        try:
            lat = float(lat)
            lng = float(lng)
            radio = float(request.GET.get('radio', 5))  # Aumentado a 5km por defecto
        except ValueError:
            return Response({"error": "lat/lng/radio deben ser números"}, status=400)

        resultado = []
        for b in Bano.objects.all():
            try:
                d = distancia_km(lat, lng, b.lat, b.lng)
            except Exception:
                continue  # Saltar baños con datos inválidos
            
            if d <= radio:
                resultado.append({
                    "id": b.id,
                    "nombre": b.nombre if b.nombre else 'Sin nombre',
                    "direccion": b.direccion if b.direccion else '',
                    "lat": b.lat,
                    "lng": b.lng,
                    "precio": b.precio if b.precio is not None else 0,
                    "limpieza": b.limpieza if b.limpieza is not None else 3,
                    "accesible": b.accesible if b.accesible is not None else False,
                    "horario": b.horario if b.horario else '',
                    "comentario": b.comentario if b.comentario else '',
                    "distancia": round(d, 2)
                })

        # Ordenar por distancia (más cercano primero)
        resultado.sort(key=lambda x: x["distancia"])
        
        return Response({
            "success": True,
            "banos": resultado,
            "total": len(resultado),
            "radio_km": radio,
            "centro": {"lat": lat, "lng": lng}
        })


# ---------------------------------------------
# API: Obtener TODOS los baños
# ---------------------------------------------
class TodosBanos(APIView):
    def get(self, request):
        banos = Bano.objects.all()
        resultado = []
        
        for b in banos:
            resultado.append({
                "id": b.id,
                "nombre": b.nombre if b.nombre else 'Sin nombre',
                "direccion": b.direccion if b.direccion else '',
                "lat": b.lat,
                "lng": b.lng,
                "precio": b.precio if b.precio is not None else 0,
                "limpieza": b.limpieza if b.limpieza is not None else 3,
                "accesible": b.accesible if b.accesible is not None else False,
                "horario": b.horario if b.horario else '',
                "comentario": b.comentario if b.comentario else '',
                "fecha_creacion": b.fecha_creacion.strftime("%d/%m/%Y") if b.fecha_creacion else '',
                "fecha_actualizacion": b.fecha_actualizacion.strftime("%d/%m/%Y") if b.fecha_actualizacion else ''
            })
        
        return Response({
            "success": True,
            "banos": resultado,
            "total": len(resultado)
        })


# ---------------------------------------------
# API: Obtener un baño específico
# ---------------------------------------------
class BanoDetalle(APIView):
    def get(self, request, id):
        try:
            b = Bano.objects.get(id=id)
            return Response({
                "success": True,
                "bano": {
                    "id": b.id,
                    "nombre": b.nombre if b.nombre else 'Sin nombre',
                    "direccion": b.direccion if b.direccion else '',
                    "lat": b.lat,
                    "lng": b.lng,
                    "precio": b.precio if b.precio is not None else 0,
                    "limpieza": b.limpieza if b.limpieza is not None else 3,
                    "accesible": b.accesible if b.accesible is not None else False,
                    "horario": b.horario if b.horario else '',
                    "comentario": b.comentario if b.comentario else '',
                    "fecha_creacion": b.fecha_creacion.strftime("%d/%m/%Y %H:%M") if b.fecha_creacion else '',
                    "fecha_actualizacion": b.fecha_actualizacion.strftime("%d/%m/%Y %H:%M") if b.fecha_actualizacion else ''
                }
            })
        except Bano.DoesNotExist:
            return Response({"success": False, "error": "Baño no encontrado"}, status=404)
        except Exception as e:
            return Response({"success": False, "error": str(e)}, status=500)


# ---------------------------------------------
# banos/views.py - Versión mejorada
# ---------------------------------------------
@csrf_exempt
def agregar_bano_api(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            
            # Validar campos requeridos
            if not data.get("nombre"):
                return JsonResponse({"success": False, "error": "El nombre es requerido"}, status=400)
            
            if not data.get("lat") or not data.get("lng"):
                return JsonResponse({"success": False, "error": "Las coordenadas son requeridas"}, status=400)
            
            # Validar que limpieza sea un número entre 1 y 5
            limpieza = data.get("limpieza")
            if limpieza:
                try:
                    limpieza = int(limpieza)
                    if limpieza < 1 or limpieza > 5:
                        limpieza = 3  # Valor por defecto
                except (ValueError, TypeError):
                    limpieza = 3  # Valor por defecto
            else:
                limpieza = 3  # Valor por defecto
            
            # Validar precio
            precio = data.get("precio", 0)
            try:
                precio = float(precio)
                if precio < 0:
                    precio = 0
            except (ValueError, TypeError):
                precio = 0
            
            # Validar coordenadas
            try:
                lat = float(data.get("lat"))
                lng = float(data.get("lng"))
            except (ValueError, TypeError):
                return JsonResponse({"success": False, "error": "Coordenadas inválidas"}, status=400)
            
            # Crear el baño con TODOS los campos
            bano = Bano.objects.create(
                nombre=data.get("nombre", "").strip(),
                direccion=data.get("direccion", "").strip(),
                precio=precio,
                limpieza=limpieza,
                accesible=data.get("accesible", False),
                comentario=data.get("comentario", "").strip(),
                horario=data.get("horario", "").strip(),
                lat=lat,
                lng=lng
            )
            
            # Devolver respuesta completa con los datos creados
            return JsonResponse({
                "success": True, 
                "id": bano.id,
                "bano": {
                    "id": bano.id,
                    "nombre": bano.nombre,
                    "direccion": bano.direccion,
                    "precio": bano.precio,
                    "limpieza": bano.limpieza,
                    "accesible": bano.accesible,
                    "comentario": bano.comentario,
                    "horario": bano.horario,
                    "lat": bano.lat,
                    "lng": bano.lng,
                    "fecha_creacion": bano.fecha_creacion.strftime("%d/%m/%Y %H:%M") if bano.fecha_creacion else ''
                },
                "message": "Baño registrado exitosamente"
            })
            
        except json.JSONDecodeError:
            return JsonResponse({"success": False, "error": "JSON inválido"}, status=400)
        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)

    return JsonResponse({"error": "Método no permitido"}, status=405)


# ---------------------------------------------
# API: Actualizar baño existente
# ---------------------------------------------
@csrf_exempt
def actualizar_bano_api(request, id):
    if request.method == "PUT":
        try:
            data = json.loads(request.body)
            
            # Buscar el baño
            try:
                bano = Bano.objects.get(id=id)
            except Bano.DoesNotExist:
                return JsonResponse({"success": False, "error": "Baño no encontrado"}, status=404)
            
            # Validar y actualizar campos
            if 'nombre' in data:
                bano.nombre = data['nombre'].strip()
            
            if 'direccion' in data:
                bano.direccion = data['direccion'].strip()
            
            if 'precio' in data:
                try:
                    bano.precio = float(data['precio'])
                except (ValueError, TypeError):
                    pass
            
            if 'limpieza' in data:
                try:
                    limpieza = int(data['limpieza'])
                    if 1 <= limpieza <= 5:
                        bano.limpieza = limpieza
                except (ValueError, TypeError):
                    pass
            
            if 'accesible' in data:
                bano.accesible = bool(data['accesible'])
            
            if 'comentario' in data:
                bano.comentario = data['comentario'].strip()
            
            if 'horario' in data:
                bano.horario = data['horario'].strip()
            
            if 'lat' in data and 'lng' in data:
                try:
                    bano.lat = float(data['lat'])
                    bano.lng = float(data['lng'])
                except (ValueError, TypeError):
                    pass
            
            bano.save()
            
            return JsonResponse({
                "success": True,
                "message": "Baño actualizado exitosamente",
                "bano": {
                    "id": bano.id,
                    "nombre": bano.nombre,
                    "lat": bano.lat,
                    "lng": bano.lng,
                    "fecha_actualizacion": bano.fecha_actualizacion.strftime("%d/%m/%Y %H:%M") if bano.fecha_actualizacion else ''
                }
            })
            
        except json.JSONDecodeError:
            return JsonResponse({"success": False, "error": "JSON inválido"}, status=400)
        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)
    
    return JsonResponse({"error": "Método no permitido"}, status=405)


# ---------------------------------------------
# API: Eliminar baño
# ---------------------------------------------
@csrf_exempt
def eliminar_bano_api(request, id):
    if request.method == "DELETE":
        try:
            bano = Bano.objects.get(id=id)
            bano.delete()
            
            return JsonResponse({
                "success": True,
                "message": "Baño eliminado exitosamente"
            })
            
        except Bano.DoesNotExist:
            return JsonResponse({"success": False, "error": "Baño no encontrado"}, status=404)
        except Exception as e:
            return JsonResponse({"success": False, "error": str(e)}, status=500)
    
    return JsonResponse({"error": "Método no permitido"}, status=405)