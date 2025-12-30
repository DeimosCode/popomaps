# banos/admin.py
from django.contrib import admin
from .models import Bano

class BanoAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'direccion', 'precio', 'horario', 'limpieza', 'accesible', 'mostrar_coordenadas')
    list_filter = ('limpieza', 'accesible')
    search_fields = ('nombre', 'direccion', 'comentario')
    list_editable = ('precio', 'limpieza', 'accesible')
    ordering = ('nombre',)
    fieldsets = (
        ('Información Básica', {
            'fields': ('nombre', 'direccion', 'precio', 'horario')
        }),
        ('Características', {
            'fields': ('limpieza', 'accesible', 'comentario')
        }),
        ('Ubicación', {
            'fields': ('lat', 'lng')
        }),
    )
    
    # Método personalizado para mostrar coordenadas
    def mostrar_coordenadas(self, obj):
        return f"{obj.lat:.5f}, {obj.lng:.5f}"
    mostrar_coordenadas.short_description = 'Coordenadas'

# Registrar el modelo
admin.site.register(Bano, BanoAdmin)