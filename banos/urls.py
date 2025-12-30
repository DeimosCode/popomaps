from django.urls import path, include
from .api.views import (
    BanosCercanos, 
    TodosBanos, 
    BanoDetalle,
    agregar_bano_api, 
    actualizar_bano_api, 
    eliminar_bano_api
)
from . import views  # Para la vista mapa


urlpatterns = [
    # Vista principal del mapa
    path('', views.mapa, name='mapa'),
    
    # APIs REST usando clases APIView
    path('api/banos-cercanos/', BanosCercanos.as_view(), name='banos_cercanos'),
    path('api/todos-banos/', TodosBanos.as_view(), name='todos_banos'),
    path('api/bano/<int:id>/', BanoDetalle.as_view(), name='bano_detalle'),
    
    # APIs usando funciones (de banos/api/views.py)
    path('api/agregar-bano/', agregar_bano_api, name='agregar_bano'),
    path('api/actualizar-bano/<int:id>/', actualizar_bano_api, name='actualizar_bano'),
    path('api/eliminar-bano/<int:id>/', eliminar_bano_api, name='eliminar_bano'),
    
     # Incluye las URLs de la API
     # API
    path('api/banos-cercanos/', BanosCercanos.as_view(), name='banos_cercanos'),
]

