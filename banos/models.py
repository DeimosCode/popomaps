from django.db import models

class Bano(models.Model):
    nombre = models.CharField(max_length=100)
    direccion = models.CharField(max_length=200, blank=True, null=True)
    lat = models.FloatField()
    lng = models.FloatField()
    precio = models.FloatField(blank=True, null=True)
    accesible = models.BooleanField(default=False)
    horario = models.CharField(max_length=100, blank=True, null=True)
    limpieza = models.IntegerField(default=5)
    comentario = models.TextField(blank=True, null=True)
    
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.nombre
