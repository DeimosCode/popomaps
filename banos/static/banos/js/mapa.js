// Ícono personalizado para baños
const banoIcon = L.icon({
    iconUrl: 'static/banos/img/banos.png',
    iconSize: [50, 50],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

// Ícono para navegación
const navigationIcon = L.icon({
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34]
});

// Variables globales
let map, tempMarker;
let isDraggingActive = false;
let dragGhostElement = null;
let banoMarkers = [];
let miUbicacion = null;
let rutaActiva = null; // Para guardar la ruta activa
let destinoRuta = null; // Para guardar el destino de la ruta
let destinoMarker = null; // Marcador de destino específico
let modoTransporte = 'driving'; // driving, walking, cycling

// Función para detectar si es móvil
function esMovil() {
    return window.innerWidth <= 768;
}

// Inicializar el mapa
function initMap() {
    // Crear el mapa con vista por defecto
    map = L.map('map').setView([-33.45, -70.66], 14);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    
    // Habilitar zoom con rueda del mouse
    map.scrollWheelZoom.enable();
    
    // Configuración específica para móvil
    if (esMovil()) {
        map.dragging.enable();
        map.touchZoom.enable();
        map.doubleClickZoom.enable();
    }
    
    // Añadir controles
    addLocationControl();
    addDragControl();
    
    // Intentar centrar en la ubicación del usuario
    setTimeout(() => {
        centrarEnUbicacionUsuario();
    }, 1000);
    
    // Cargar baños existentes
    cargarBanos();
    
    // Configurar eventos del mapa
    configurarEventosMapa();
}

// Añadir control de ubicación
function addLocationControl() {
    const locateControl = L.control({ position: 'topleft' });
    
    locateControl.onAdd = function() {
        const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-custom');
        container.style.cssText = 'margin-top: 70px; cursor: pointer;';
        
        const button = L.DomUtil.create('a', '', container);
        button.href = '#';
        button.title = 'Centrar en mi ubicación';
        button.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; background-color: #2196f3; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">
                <i class="fa-solid fa-location-crosshairs" style="color: white; font-size: 16px;"></i>
            </div>
        `;
        
        L.DomEvent.on(button, 'click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            centrarEnUbicacionUsuario();
        });
        
        L.DomEvent.disableClickPropagation(container);
        return container;
    };
    
    locateControl.addTo(map);
}

// Función para centrar en la ubicación del usuario
function centrarEnUbicacionUsuario() {
    if (!navigator.geolocation) {
        mostrarNotificacion('Tu navegador no soporta geolocalización', 'warning');
        return;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    };
    
    navigator.geolocation.getCurrentPosition(
        function(position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const precision = position.coords.accuracy;
            
            console.log(`GPS Obtenido: ${lat}, ${lng} (${precision}m)`);
            
            miUbicacion = { lat, lng };
            
            map.setView([lat, lng], 16);
            agregarMarcadorUsuario(lat, lng);
            actualizarDistanciasBanos();
            
            mostrarNotificacion(`Ubicación obtenida (${Math.round(precision)}m)`, 'success');
        },
        function(error) {
            console.warn('Error GPS:', error);
            mostrarNotificacion('No se pudo obtener tu ubicación', 'error');
        },
        options
    );
}

// Agregar marcador del usuario (simplificado - sin precisión ajustable)
function agregarMarcadorUsuario(lat, lng) {
    if (window.userMarker) {
        map.removeLayer(window.userMarker);
        if (window.userMarker.accuracyCircle) {
            map.removeLayer(window.userMarker.accuracyCircle);
        }
    }
    
    const radio = 20; // Radio fijo de 20 metros
    
    const accuracyCircle = L.circle([lat, lng], {
        radius: radio,
        color: '#2196f3',
        fillColor: '#2196f3',
        fillOpacity: 0.15,
        weight: 2,
        dashArray: '5, 5'
    }).addTo(map);
    
    window.userMarker = L.marker([lat, lng], {
        icon: L.divIcon({
            className: 'user-location-marker',
            html: `
                <div style="
                    width: 24px;
                    height: 24px;
                    background: #2196f3;
                    border: 3px solid white;
                    border-radius: 50%;
                    box-shadow: 0 2px 8px rgba(33, 150, 243, 0.5);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 12px;
                ">
                    <i class="fa-solid fa-location-dot"></i>
                </div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        }),
        zIndexOffset: 1000
    }).addTo(map);
    
    window.userMarker.accuracyCircle = accuracyCircle;
    
    window.userMarker.bindPopup(`
        <div style="text-align: center; padding: 10px; min-width: 200px;">
            <b style="color: #2196f3;">📍 Tu ubicación</b><br>
            <small style="color: #6b7280;">
                Lat: ${lat.toFixed(6)}<br>
                Lng: ${lng.toFixed(6)}<br>
                Precisión: 20m
            </small>
        </div>
    `);
    
    setTimeout(() => {
        window.userMarker.openPopup();
        setTimeout(() => {
            if (window.userMarker && window.userMarker.getPopup()) {
                window.userMarker.closePopup();
            }
        }, 4000);
    }, 500);
}

// Función para calcular distancia entre dos puntos (Haversine formula)
function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

// Actualizar distancias de todos los baños
function actualizarDistanciasBanos() {
    if (!miUbicacion) return;
    
    banoMarkers.forEach((marker, index) => {
        const latlng = marker.getLatLng();
        const distancia = calcularDistancia(
            miUbicacion.lat, miUbicacion.lng,
            latlng.lat, latlng.lng
        );
        
        const popup = marker.getPopup();
        if (popup) {
            const contenido = popup.getContent();
            
            if (contenido.includes('A ')) {
                const distanciaFormateada = distancia < 1 
                    ? `${(distancia * 1000).toFixed(0)}m` 
                    : `${distancia.toFixed(2)}km`;
                
                const nuevoContenido = contenido.replace(
                    /A [\d\.]+[a-zA-Z]+/,
                    `A ${distanciaFormateada}`
                );
                
                marker.setPopupContent(nuevoContenido);
            }
        }
    });
}

// Control personalizado para arrastrar baño
function addDragControl() {
    const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
    container.style.cssText = 'margin-top: 10px; cursor: pointer;';
    
    const button = L.DomUtil.create('a', '', container);
    button.href = '#';
    button.title = 'Arrastrar baño al mapa';
    button.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; position: relative; background-color: #00c2a8; border-radius: 4px;">
            <img src="static/banos/img/banos.png" alt="Baño" style="width: 20px; height: 20px; filter: brightness(0) invert(1);">
            <div style="position: absolute; bottom: -3px; right: -3px; font-size: 12px; color: white; background: #00c2a8; border-radius: 50%; width: 14px; height: 14px; display: flex; align-items: center; justify-content: center;">
                <i class="fa-solid fa-hand-pointer" style="font-size: 8px;"></i>
            </div>
        </div>
    `;
    
    L.DomEvent.on(button, 'click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        iniciarArrastre(e);
    });
    
    L.DomEvent.disableClickPropagation(container);
    
    const controlContainer = document.querySelector('.leaflet-control-container .leaflet-top.leaflet-left');
    if (controlContainer) {
        controlContainer.appendChild(container);
    }
}

// Iniciar arrastre
function iniciarArrastre(e) {
    crearElementoFantasma();
    
    document.addEventListener('mousemove', moverElementoFantasma);
    document.addEventListener('mouseup', soltarElementoFantasma);
    
    document.body.style.cursor = 'grabbing';
    isDraggingActive = true;
    
    const clientX = e.clientX || 0;
    const clientY = e.clientY || 0;
    
    if (dragGhostElement) {
        dragGhostElement.style.left = (clientX - 25) + 'px';
        dragGhostElement.style.top = (clientY - 25) + 'px';
    }
    
    mostrarInstruccionArrastre();
}

// Crear elemento fantasma
function crearElementoFantasma() {
    if (dragGhostElement) {
        document.body.removeChild(dragGhostElement);
    }
    
    dragGhostElement = document.createElement('div');
    dragGhostElement.id = 'drag-ghost-bano';
    dragGhostElement.style.cssText = `
        position: fixed;
        width: 50px;
        height: 50px;
        background: #00c2a8;
        border-radius: 50%;
        pointer-events: none;
        z-index: 2000;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 6px 25px rgba(0,0,0,0.3);
        opacity: 0.9;
    `;
    
    const ghostIcon = document.createElement('img');
    ghostIcon.src = 'static/banos/img/banos.png';
    ghostIcon.style.width = '60px';
    ghostIcon.style.height = '60px';
    ghostIcon.style.filter = 'brightness(0) invert(1)';
    
    dragGhostElement.appendChild(ghostIcon);
    document.body.appendChild(dragGhostElement);
}

// Mover elemento fantasma
function moverElementoFantasma(e) {
    if (!isDraggingActive || !dragGhostElement) return;
    
    dragGhostElement.style.left = (e.clientX - 25) + 'px';
    dragGhostElement.style.top = (e.clientY - 25) + 'px';
    
    const rect = map.getContainer().getBoundingClientRect();
    const isOverMap = e.clientX >= rect.left && e.clientX <= rect.right &&
                      e.clientY >= rect.top && e.clientY <= rect.bottom;
    
    if (isOverMap) {
        map.getContainer().style.border = '3px dashed #00c2a8';
    } else {
        map.getContainer().style.border = '';
    }
}

// Soltar elemento fantasma
function soltarElementoFantasma(e) {
    if (!isDraggingActive) return;
    
    document.removeEventListener('mousemove', moverElementoFantasma);
    document.removeEventListener('mouseup', soltarElementoFantasma);
    
    document.body.style.cursor = '';
    
    const rect = map.getContainer().getBoundingClientRect();
    const isOverMap = e.clientX >= rect.left && e.clientX <= rect.right &&
                      e.clientY >= rect.top && e.clientY <= rect.bottom;
    
    if (isOverMap && dragGhostElement) {
        const pointX = e.clientX - rect.left;
        const pointY = e.clientY - rect.top;
        const latlng = map.containerPointToLatLng(L.point(pointX, pointY));
        
        colocarMarcadorArrastrado(latlng);
        
        setTimeout(() => {
            abrirPanelAgregar();
        }, 300);
    }
    
    if (dragGhostElement) {
        document.body.removeChild(dragGhostElement);
        dragGhostElement = null;
    }
    
    map.getContainer().style.border = '';
    isDraggingActive = false;
}

// Mostrar instrucción de arrastre
function mostrarInstruccionArrastre() {
    const instruction = L.popup()
        .setLatLng(map.getCenter())
        .setContent(`
            <div style="text-align: center; padding: 10px;">
                <div style="font-size: 24px; color: #00c2a8; margin-bottom: 10px;">📍</div>
                <b style="color: #00c2a8;">¡Arrastra el baño aquí!</b><br>
                <small>Suelta el icono en la ubicación exacta</small>
            </div>
        `)
        .openOn(map);
    
    setTimeout(() => {
        if (map.hasLayer(instruction)) {
            map.closePopup(instruction);
        }
    }, 3000);
}

// Colocar marcador arrastrado
function colocarMarcadorArrastrado(latlng) {
    if (tempMarker) {
        map.removeLayer(tempMarker);
    }
    
    tempMarker = L.marker(latlng, {
        icon: banoIcon,
        draggable: true,
        zIndexOffset: 1000
    }).addTo(map);
    
    tempMarker.on('dragend', function(e) {
        const position = e.target.getLatLng();
        window.latlngSeleccionada = { lat: position.lat, lng: position.lng };
        actualizarCoordenadasUI();
    });
    
    tempMarker.on('click', function() {
        abrirPanelAgregar();
    });
    
    tempMarker.bindPopup(`
        <div style="text-align: center; padding: 10px;">
            <b style="color: #00c2a8;">📍 Ubicación seleccionada</b><br>
            <small>Haz clic para abrir el formulario</small><br>
            <small>Arrastra para ajustar posición</small>
        </div>
    `);
    
    tempMarker.openPopup();
    
    window.latlngSeleccionada = { lat: latlng.lat, lng: latlng.lng };
    map.setView(latlng, Math.max(map.getZoom(), 16));
    actualizarCoordenadasUI();
}

// Cargar baños existentes
function cargarBanos() {
    const center = map.getCenter();
    
    const apiUrl = `/api/banos-cercanos/?lat=${center.lat}&lng=${center.lng}&radio=50`;
    
    fetch(apiUrl)
    .then(res => res.json())
    .then(data => {
        console.log('Datos recibidos:', data);
        
        if (data.error || data.success === false) {
            console.error('Error:', data.error || data);
            return;
        }
        
        const banosArray = data.banos || [];
        
        limpiarMarcadoresBanos();
        
        banosArray.forEach(b => {
            crearMarcadorBano(b);
        });
        
        if (miUbicacion) {
            actualizarDistanciasBanos();
        }
        
    })
    .catch(err => {
        console.error('Error:', err);
    });
}

// Crear marcador para un baño - CON FUNCIÓN DE RUTA
function crearMarcadorBano(b) {
    const banoData = {
        id: b.id || Date.now(),
        nombre: b.nombre || 'Baño sin nombre',
        direccion: b.direccion || '',
        lat: b.lat || 0,
        lng: b.lng || 0,
        precio: b.precio || 0,
        limpieza: b.limpieza || 3,
        accesible: b.accesible || false,
        horario: b.horario || '',
        comentario: b.comentario || '',
        distancia: miUbicacion ? calcularDistancia(
            miUbicacion.lat, miUbicacion.lng,
            b.lat || 0, b.lng || 0
        ) : 0
    };
    
    if (!banoData.lat || !banoData.lng) {
        console.warn('Baño sin coordenadas válidas:', banoData);
        return;
    }
    
    let marker = L.marker([banoData.lat, banoData.lng], {
        icon: banoIcon,
        riseOnHover: true
    }).addTo(map);
    
    marker.banoData = banoData;
    
    banoMarkers.push(marker);
    
    const popupContent = crearPopupBano(banoData, marker);
    marker.bindPopup(popupContent);
}

// Crear contenido HTML para el popup del baño - CON BOTÓN DE RUTA
function crearPopupBano(b, marker) {
    let distanciaTexto = '';
    if (b.distancia) {
        if (b.distancia < 1) {
            distanciaTexto = `${(b.distancia * 1000).toFixed(0)} metros`;
        } else {
            distanciaTexto = `${b.distancia.toFixed(2)} km`;
        }
    }
    
    return `
        <div style="min-width: 250px; max-width: 320px; padding: 10px; font-family: Arial, sans-serif;">
            <div style="display: flex; align-items: center; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 8px;">
                <img src="static/banos/img/banos.png" alt="Baño" style="width: 50px; height: 50px; margin-right: 10px;">
                <div style="flex: 1; min-width: 0;">
                    <h3 style="margin: 0; color: #333; font-size: 14px; line-height: 1.3; overflow: hidden; text-overflow: ellipsis;">${b.nombre}</h3>
                    ${b.direccion ? `<small style="color: #666; font-size: 11px; display: block; margin-top: 2px; overflow: hidden; text-overflow: ellipsis;">${b.direccion}</small>` : ''}
                </div>
            </div>
            
            <div style="margin-bottom: 8px;">
                <div style="display: flex; align-items: center; margin-bottom: 6px;">
                    <span style="color: #00c2a8; margin-right: 8px; min-width: 70px; font-weight: 600; font-size: 12px;">Precio:</span>
                    <span style="background: #f0f9ff; padding: 3px 8px; border-radius: 15px; font-weight: bold; color: #0369a1; font-size: 12px;">
                        $${b.precio > 0 ? b.precio : 'Gratis'}
                    </span>
                </div>
                
                <div style="display: flex; align-items: center; margin-bottom: 6px;">
                    <span style="color: #00c2a8; margin-right: 8px; min-width: 70px; font-weight: 600; font-size: 12px;">Limpieza:</span>
                    <span style="color: #f59e0b; font-size: 12px;">
                        ${b.limpieza ? '⭐'.repeat(b.limpieza) : 'N/A'}
                        <small style="color: #666; margin-left: 5px; font-size: 10px;">(${b.limpieza || 0}/5)</small>
                    </span>
                </div>
                
                <div style="display: flex; align-items: center; margin-bottom: 6px;">
                    <span style="color: #00c2a8; margin-right: 8px; min-width: 70px; font-weight: 600; font-size: 12px;">Accesible:</span>
                    <span style="color: ${b.accesible ? '#10b981' : '#ef4444'}; font-weight: 600; font-size: 12px;">
                        ${b.accesible ? '♿ Sí' : 'No'}
                    </span>
                </div>
                
                ${b.horario ? `
                <div style="display: flex; align-items: flex-start; margin-bottom: 6px;">
                    <span style="color: #00c2a8; margin-right: 8px; min-width: 70px; font-weight: 600; font-size: 12px;">Horario:</span>
                    <span style="color: #333; font-size: 11px; flex: 1;">${b.horario}</span>
                </div>
                ` : ''}
                
                ${b.comentario ? `
                <div style="margin-top: 8px; padding: 6px; background: #f9f9f9; border-radius: 6px; border-left: 3px solid #00c2a8;">
                    <div style="color: #00c2a8; font-weight: 600; margin-bottom: 3px; font-size: 11px;">Comentario:</div>
                    <div style="color: #555; font-size: 11px; font-style: italic; max-height: 60px; overflow-y: auto;">"${b.comentario}"</div>
                </div>
                ` : ''}
            </div>
            
            ${b.distancia ? `
            <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
                <small style="color: #666; background: #f5f5f5; padding: 2px 8px; border-radius: 10px; font-size: 10px;">
                    <i class="fa-solid fa-location-arrow" style="margin-right: 3px;"></i>
                    A ${distanciaTexto} de ti
                </small>
            </div>
            ` : ''}
            
            <div style="margin-top: 15px; display: flex; gap: 8px; flex-wrap: wrap;">
                <button onclick="calcularRuta(${b.lat}, ${b.lng}, 'driving')" 
                        style="flex: 1; background: #3b82f6; color: white; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 70px;">
                    <i class="fa-solid fa-car"></i> Auto
                </button>
                <button onclick="calcularRuta(${b.lat}, ${b.lng}, 'walking')" 
                        style="flex: 1; background: #10b981; color: white; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 70px;">
                    <i class="fa-solid fa-person-walking"></i> Caminar
                </button>
                <button onclick="calcularRuta(${b.lat}, ${b.lng}, 'cycling')" 
                        style="flex: 1; background: #f59e0b; color: white; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 70px;">
                    <i class="fa-solid fa-bicycle"></i> Bici
                </button>
            </div>
            
            ${b.distancia ? `
            <div style="margin-top: 8px; padding: 5px; background: #f8f9fa; border-radius: 6px; font-size: 11px; color: #6b7280; text-align: center;">
                <i class="fa-solid fa-clock"></i> Estimado: 
                ${b.distancia < 1 ? 
                    `~${Math.ceil((b.distancia * 1000 / 83) * 60)} min caminando • ~${Math.ceil((b.distancia * 1000 / 250) * 60)} min en bici` : 
                    `~${Math.ceil((b.distancia / 5) * 60)} min caminando • ~${Math.ceil((b.distancia / 15) * 60)} min en bici`
                }
            </div>
            ` : ''}
            
            <div style="margin-top: 10px;">
                <button onclick="mostrarInstrucciones(${b.lat}, ${b.lng})" 
                        style="width: 100%; background: #8b5cf6; color: white; border: none; padding: 10px; border-radius: 6px; cursor: pointer; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <i class="fa-solid fa-directions"></i> Ver instrucciones detalladas
                </button>
            </div>
        </div>
    `;
}

// Función para verificar y ajustar tiempos de ruta - MEJORADA
function verificarTiempoRuta(distanciaKm, duracionMin, modo) {
    console.log(`Verificando: ${distanciaKm} km en ${modo} - Tiempo reportado: ${duracionMin} min`);
    
    // Tiempos esperados por kilómetro
    const minutosPorKm = {
        'driving': 1.5,    // 1.5 min/km = 40 km/h
        'walking': 12,     // 12 min/km = 5 km/h
        'cycling': 4       // 4 min/km = 15 km/h
    };
    
    const tiempoEsperado = Math.ceil(distanciaKm * minutosPorKm[modo]);
    
    console.log(`Tiempo esperado para ${distanciaKm} km: ${tiempoEsperado} min`);
    
    // Verificar si el tiempo está dentro de un rango razonable
    const esRazonable = duracionMin >= tiempoEsperado * 0.7 && duracionMin <= tiempoEsperado * 1.5;
    
    if (!esRazonable) {
        console.warn(`Tiempo inusual: ${duracionMin} min para ${distanciaKm} km en ${modo} (esperado: ${tiempoEsperado} min)`);
    }
    
    return esRazonable;
}

// Calcular ruta usando OpenStreetMap Routing Service - VERSIÓN CORREGIDA
function calcularRuta(latDestino, lngDestino, modo = 'driving') {
    if (!miUbicacion) {
        mostrarNotificacion('Primero necesito tu ubicación para calcular la ruta', 'warning');
        centrarEnUbicacionUsuario();
        return;
    }
    
    // Limpiar ruta anterior
    limpiarRuta();
    
    modoTransporte = modo;
    destinoRuta = { lat: latDestino, lng: lngDestino };
    
    // Mostrar indicador de carga
    const loadingPopup = L.popup()
        .setLatLng([(miUbicacion.lat + latDestino) / 2, (miUbicacion.lng + lngDestino) / 2])
        .setContent(`
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 24px; color: #3b82f6; margin-bottom: 10px;">
                    <i class="fa-solid fa-route fa-spin"></i>
                </div>
                <b>Calculando ruta...</b><br>
                <small style="color: #6b7280;">
                    ${modo === 'driving' ? '🚗 En auto' : modo === 'walking' ? '🚶 Caminando' : '🚴 En bicicleta'}
                </small>
            </div>
        `)
        .openOn(map);
    
    // Construir URL para OSRM (Open Source Routing Machine)
    const profile = modo === 'driving' ? 'driving' : modo === 'walking' ? 'walking' : 'cycling';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${miUbicacion.lng},${miUbicacion.lat};${lngDestino},${latDestino}?overview=full&geometries=geojson&steps=true`;
    
    console.log('Calculando ruta con URL:', url);
    
    fetch(url)
        .then(response => response.json())
        .then(data => {
            map.closePopup(loadingPopup);
            
            if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
                mostrarNotificacion('No se pudo calcular la ruta', 'error');
                return;
            }
            
            const route = data.routes[0];
            const distancia = (route.distance / 1000).toFixed(2); // km
            
            // CORRECCIÓN IMPORTANTE: OSRM devuelve duración en segundos
            // Convertir segundos a minutos (redondeado hacia arriba)
            let duracionSegundos = route.duration;
            let duracionMinutos = Math.ceil(duracionSegundos / 60);
            
            // Ajuste para tiempos muy cortos
            if (duracionMinutos < 1) {
                duracionMinutos = 1; // Mínimo 1 minuto
            }
            
            console.log(`Duración OSRM: ${duracionSegundos} segundos = ${duracionMinutos} minutos`);
            console.log(`Distancia: ${distancia} km, Modo: ${modo}`);
            
            // Verificar si el tiempo es realista
            const distanciaNum = parseFloat(distancia);
            
            // Si la duración parece incorrecta para la distancia, recalcular
            if (modo === 'walking') {
                // Para caminar: 5 km/h = 12 minutos por km
                const tiempoEsperado = Math.ceil(distanciaNum * 12);
                if (duracionMinutos < tiempoEsperado * 0.5 || duracionMinutos > tiempoEsperado * 2) {
                    console.log(`Tiempo ajustado para caminar: ${tiempoEsperado} minutos (era ${duracionMinutos})`);
                    duracionMinutos = tiempoEsperado;
                }
            } else if (modo === 'cycling') {
                // Para bici: 15 km/h = 4 minutos por km
                const tiempoEsperado = Math.ceil(distanciaNum * 4);
                if (duracionMinutos < tiempoEsperado * 0.5 || duracionMinutos > tiempoEsperado * 2) {
                    console.log(`Tiempo ajustado para bici: ${tiempoEsperado} minutos (era ${duracionMinutos})`);
                    duracionMinutos = tiempoEsperado;
                }
            } else if (modo === 'driving') {
                // Para auto: 40 km/h = 1.5 minutos por km
                const tiempoEsperado = Math.ceil(distanciaNum * 1.5);
                if (duracionMinutos < tiempoEsperado * 0.5 || duracionMinutos > tiempoEsperado * 2) {
                    console.log(`Tiempo ajustado para auto: ${tiempoEsperado} minutos (era ${duracionMinutos})`);
                    duracionMinutos = tiempoEsperado;
                }
            }
            
            // Dibujar la ruta en el mapa
            const routeCoordinates = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);
            
            rutaActiva = L.polyline(routeCoordinates, {
                color: modo === 'driving' ? '#3b82f6' : modo === 'walking' ? '#10b981' : '#f59e0b',
                weight: 5,
                opacity: 0.7,
                dashArray: modo === 'walking' ? '10, 10' : null
            }).addTo(map);
            
            // Añadir marcador de destino (guardar referencia para limpiarlo después)
            destinoMarker = L.marker([latDestino, lngDestino], {
                icon: navigationIcon
            }).addTo(map);
            
            destinoMarker.bindPopup(`
                <div style="text-align: center; padding: 10px; min-width: 200px;">
                    <b style="color: #ef4444;">📍 Destino</b><br>
                    <small style="color: #6b7280;">
                        ${distancia} km • ${duracionMinutos} min<br>
                        ${modo === 'driving' ? '🚗 En auto' : modo === 'walking' ? '🚶 Caminando' : '🚴 En bicicleta'}
                    </small>
                </div>
            `).openPopup();
            
            // Ajustar vista para mostrar toda la ruta
            const bounds = rutaActiva.getBounds();
            map.fitBounds(bounds.pad(0.1));
            
            // Mostrar información de la ruta
            mostrarInfoRuta(distancia, duracionMinutos, modo);
            
            // Añadir botón para limpiar ruta
            añadirControlLimpiarRuta();
            
            mostrarNotificacion(`Ruta calculada: ${distancia} km • ${duracionMinutos} min`, 'success');
            
        })
        .catch(error => {
            console.error('Error calculando ruta:', error);
            map.closePopup(loadingPopup);
            mostrarNotificacion('Error al calcular la ruta. Intenta nuevamente.', 'error');
        });
}

// Mostrar información de la ruta
function mostrarInfoRuta(distancia, duracion, modo) {
    // Depuración
    console.log(`mostrarInfoRuta recibió: distancia=${distancia}, duracion=${duracion}, modo=${modo}`);
    
    // Crear panel de información de ruta
    const infoDiv = document.getElementById('ruta-info');
    if (infoDiv) {
        infoDiv.remove();
    }
    
    const rutaInfo = document.createElement('div');
    rutaInfo.id = 'ruta-info';
    rutaInfo.style.cssText = `
        position: fixed;
        bottom: ${esMovil() ? '60px' : '70px'};
        left: 20px;
        right: 20px;
        background: white;
        border-radius: 12px;
        padding: 15px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.15);
        z-index: 1100;
        max-width: 500px;
        margin: 0 auto;
    `;
    
    // Asegurarnos de que duracion sea un número
    duracion = parseInt(duracion) || 1;
    
    rutaInfo.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="display: flex; align-items: center; gap: 10px;">
                <div style="width: 40px; height: 40px; border-radius: 50%; background: ${modo === 'driving' ? '#3b82f6' : modo === 'walking' ? '#10b981' : '#f59e0b'}; display: flex; align-items: center; justify-content: center; color: white; font-size: 18px;">
                    <i class="fa-solid ${modo === 'driving' ? 'fa-car' : modo === 'walking' ? 'fa-person-walking' : 'fa-bicycle'}"></i>
                </div>
                <div>
                    <div style="font-weight: bold; font-size: 16px; color: #1f2937;">Ruta activa</div>
                    <div style="font-size: 14px; color: #6b7280;">${modo === 'driving' ? 'En auto' : modo === 'walking' ? 'Caminando' : 'En bicicleta'}</div>
                </div>
            </div>
            <button onclick="limpiarRuta()" style="background: #ef4444; color: white; border: none; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer;">
                <i class="fa-solid fa-times"></i>
            </button>
        </div>
        
        <div style="display: flex; justify-content: space-around; margin: 15px 0; padding: 10px; background: #f9fafb; border-radius: 8px;">
            <div style="text-align: center;">
                <div style="font-size: 20px; font-weight: bold; color: #1f2937;">${distancia}</div>
                <div style="font-size: 12px; color: #6b7280;">kilómetros</div>
            </div>
            <div style="text-align: center;">
                <div style="font-size: 20px; font-weight: bold; color: #1f2937;">${duracion}</div>
                <div style="font-size: 12px; color: #6b7280;">minutos</div>
            </div>
            <div style="text-align: center;">
                <div style="font-size: 20px; font-weight: bold; color: #1f2937;">${modo === 'driving' ? '🚗' : modo === 'walking' ? '🚶' : '🚴'}</div>
                <div style="font-size: 12px; color: #6b7280;">${modo === 'driving' ? 'Auto' : modo === 'walking' ? 'Caminar' : 'Bici'}</div>
            </div>
        </div>
        
        <div style="display: flex; gap: 10px;">
            <button onclick="abrirEnGoogleMaps()" style="flex: 1; background: #4285f4; color: white; border: none; padding: 10px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px;">
                <i class="fa-brands fa-google"></i> Google Maps
            </button>
            <button onclick="compartirRuta()" style="flex: 1; background: #00c2a8; color: white; border: none; padding: 10px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px;">
                <i class="fa-solid fa-share"></i> Compartir
            </button>
        </div>
    `;
    
    document.body.appendChild(rutaInfo);
}

// Añadir control para limpiar ruta
function añadirControlLimpiarRuta() {
    // Limpiar control anterior si existe
    const oldControl = document.querySelector('.leaflet-control-limpia-ruta');
    if (oldControl) {
        oldControl.remove();
    }
    
    const limpiarControl = L.control({ position: 'topright' });
    
    limpiarControl.onAdd = function(map) {
        const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-limpia-ruta');
        container.style.cssText = `
            background: white;
            border-radius: 4px;
            padding: 5px;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            cursor: pointer;
        `;
        
        container.innerHTML = `
            <div style="display: flex; align-items: center; padding: 5px 10px; color: #ef4444; font-weight: bold; font-size: 14px;">
                <i class="fa-solid fa-times-circle" style="margin-right: 5px;"></i>
                Limpiar ruta
            </div>
        `;
        
        container.onclick = limpiarRuta;
        
        L.DomEvent.disableClickPropagation(container);
        return container;
    };
    
    limpiarControl.addTo(map);
}

// Limpiar ruta - CORREGIDO: Ahora también limpia el marcador de destino
function limpiarRuta() {
    // Limpiar la ruta (línea)
    if (rutaActiva) {
        map.removeLayer(rutaActiva);
        rutaActiva = null;
    }
    
    // Limpiar el marcador de destino específico
    if (destinoMarker) {
        map.removeLayer(destinoMarker);
        destinoMarker = null;
    }
    
    // Remover panel de información
    const infoDiv = document.getElementById('ruta-info');
    if (infoDiv) {
        infoDiv.remove();
    }
    
    // Remover control de limpiar
    const limpiarControl = document.querySelector('.leaflet-control-limpia-ruta');
    if (limpiarControl) {
        limpiarControl.remove();
    }
    
    destinoRuta = null;
    mostrarNotificacion('Ruta eliminada', 'info');
}

// Abrir en Google Maps
function abrirEnGoogleMaps() {
    if (!miUbicacion || !destinoRuta) return;
    
    const url = `https://www.google.com/maps/dir/${miUbicacion.lat},${miUbicacion.lng}/${destinoRuta.lat},${destinoRuta.lng}/`;
    window.open(url, '_blank');
}

// Compartir ruta
function compartirRuta() {
    if (!miUbicacion || !destinoRuta) return;
    
    const url = `https://www.google.com/maps/dir/${miUbicacion.lat},${miUbicacion.lng}/${destinoRuta.lat},${destinoRuta.lng}/`;
    
    if (navigator.share) {
        navigator.share({
            title: 'Ruta al baño público',
            text: 'Mira esta ruta que encontré para llegar al baño público',
            url: url
        });
    } else {
        navigator.clipboard.writeText(url).then(() => {
            mostrarNotificacion('URL copiada al portapapeles', 'success');
        });
    }
}

// Mostrar instrucciones detalladas - CORREGIDA
function mostrarInstrucciones(lat, lng) {
    if (!miUbicacion) {
        mostrarNotificacion('Necesito tu ubicación primero', 'warning');
        return;
    }
    
    const profile = 'driving';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${miUbicacion.lng},${miUbicacion.lat};${lng},${lat}?overview=full&steps=true`;
    
    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
                mostrarNotificacion('No se pudieron obtener instrucciones', 'error');
                return;
            }
            
            const route = data.routes[0];
            const instrucciones = route.legs[0].steps.map((step, index) => {
                const distancia = (step.distance / 1000).toFixed(2);
                let duracion = Math.ceil(step.duration / 60); // Convertir segundos a minutos
                if (duracion < 1) duracion = 1;
                
                let instruccion = step.maneuver.instruction;
                instruccion = instruccion.replace(/<[^>]*>/g, '');
                
                return `
                    <div style="margin-bottom: 10px; padding: 10px; background: ${index % 2 === 0 ? '#f9fafb' : 'white'}; border-radius: 6px; border-left: 3px solid #3b82f6;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span style="font-weight: bold; color: #1f2937;">Paso ${index + 1}</span>
                            <span style="color: #6b7280; font-size: 12px;">${duracion} min • ${distancia} km</span>
                        </div>
                        <div style="color: #4b5563; font-size: 13px;">${instruccion}</div>
                    </div>
                `;
            }).join('');
            
            let duracionTotal = Math.ceil(route.duration / 60);
            if (duracionTotal < 1) duracionTotal = 1;
            const distanciaTotal = (route.distance / 1000).toFixed(2);
            
            L.popup()
                .setLatLng([(miUbicacion.lat + lat) / 2, (miUbicacion.lng + lng) / 2])
                .setContent(`
                    <div style="max-width: 300px; max-height: 400px; overflow-y: auto; padding: 10px;">
                        <div style="font-weight: bold; font-size: 16px; color: #1f2937; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #3b82f6;">
                            <i class="fa-solid fa-list-ol" style="margin-right: 8px; color: #3b82f6;"></i>
                            Instrucciones de ruta
                        </div>
                        ${instrucciones}
                        <div style="margin-top: 15px; padding-top: 10px; border-top: 1px solid #e5e7eb; text-align: center;">
                            <small style="color: #6b7280;">
                                Distancia total: ${distanciaTotal} km<br>
                                Tiempo total: ${duracionTotal} minutos
                            </small>
                        </div>
                    </div>
                `)
                .openOn(map);
                
        })
        .catch(error => {
            console.error('Error obteniendo instrucciones:', error);
            mostrarNotificacion('Error al obtener instrucciones', 'error');
        });
}

// Limpiar todos los marcadores de baños
function limpiarMarcadoresBanos() {
    banoMarkers.forEach(marker => {
        map.removeLayer(marker);
    });
    banoMarkers = [];
}

// Configurar eventos del mapa
function configurarEventosMapa() {
    let reloadTimeout;
    
    map.on('moveend', function() {
        clearTimeout(reloadTimeout);
        reloadTimeout = setTimeout(() => {
            if (map.getZoom() >= 12) {
                cargarBanos();
            }
        }, 1000);
    });
    
    map.on('zoomend', function() {
        if (map.getZoom() >= 12) {
            clearTimeout(reloadTimeout);
            reloadTimeout = setTimeout(() => {
                cargarBanos();
            }, 500);
        }
    });
}

// Abrir panel para agregar baño
function abrirPanelAgregar() {
    const sheet = document.getElementById('sheet');
    if (!sheet) return;
    
    const oldOverlay = document.getElementById('sheet-overlay');
    if (oldOverlay) {
        document.body.removeChild(oldOverlay);
    }
    
    const overlay = document.createElement('div');
    overlay.id = 'sheet-overlay';
    overlay.className = 'sheet-overlay';
    overlay.onclick = cancelarBano;
    document.body.appendChild(overlay);
    
    sheet.classList.remove('hidden');
    sheet.classList.add('active');
    setTimeout(() => {
        overlay.classList.add('active');
        document.body.classList.add('body-no-scroll');
    }, 10);
    
    if (window.latlngSeleccionada) {
        actualizarCoordenadasUI();
    }
}

// Seleccionar en mapa
function seleccionarEnMapa() {
    if (tempMarker) {
        map.removeLayer(tempMarker);
        tempMarker = null;
    }
    
    const instruction = L.popup()
        .setLatLng(map.getCenter())
        .setContent(`
            <div style="text-align: center; padding: 10px;">
                <b style="color: #00c2a8;">Haz clic en el mapa</b><br>
                <small>para seleccionar la ubicación</small>
            </div>
        `)
        .openOn(map);
    
    function colocarPorClic(e) {
        colocarMarcadorArrastrado(e.latlng);
        map.closePopup(instruction);
        map.off('click', colocarPorClic);
    }
    
    map.on('click', colocarPorClic);
    
    setTimeout(() => {
        if (map.hasLayer(instruction)) {
            map.closePopup(instruction);
        }
        map.off('click', colocarPorClic);
    }, 10000);
}

// Usar mi ubicación
function usarMiUbicacion() {
    if (!navigator.geolocation) {
        mostrarNotificacion('Geolocalización no soportada', 'error');
        return;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    };
    
    navigator.geolocation.getCurrentPosition(
        function(position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            
            colocarMarcadorArrastrado([lat, lng]);
            mostrarNotificacion('Ubicación obtenida', 'success');
            
            miUbicacion = { lat, lng };
            actualizarDistanciasBanos();
        },
        function(error) {
            mostrarNotificacion('No se pudo obtener ubicación', 'error');
        },
        options
    );
}

// Actualizar coordenadas en UI
function actualizarCoordenadasUI() {
    if (!window.latlngSeleccionada) return;
    
    const lat = window.latlngSeleccionada.lat;
    const lng = window.latlngSeleccionada.lng;
    
    const ubicacionCoords = document.getElementById('ubicacion-coords');
    if (ubicacionCoords) {
        ubicacionCoords.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
    
    const ubicacionStatus = document.getElementById('ubicacion-status');
    if (ubicacionStatus) {
        ubicacionStatus.innerHTML = `
            <div style="color: #10b981; font-weight: 600; font-size: 14px;">
                <i class="fa-solid fa-check-circle"></i> Ubicación seleccionada
            </div>
        `;
    }
}

// Cancelar agregar baño
function cancelarBano() {
    if (tempMarker) {
        map.removeLayer(tempMarker);
        tempMarker = null;
    }
    
    window.latlngSeleccionada = null;
    
    const sheet = document.getElementById('sheet');
    if (sheet) {
        sheet.classList.remove('active');
        setTimeout(() => {
            sheet.classList.add('hidden');
        }, 400);
    }
    
    const overlay = document.getElementById('sheet-overlay');
    if (overlay) {
        overlay.classList.remove('active');
        setTimeout(() => {
            if (overlay.parentNode) {
                document.body.removeChild(overlay);
            }
        }, 300);
        document.body.classList.remove('body-no-scroll');
    }
    
    const ubicacionCoords = document.getElementById('ubicacion-coords');
    if (ubicacionCoords) {
        ubicacionCoords.textContent = 'No seleccionada';
    }
    
    const ubicacionStatus = document.getElementById('ubicacion-status');
    if (ubicacionStatus) {
        ubicacionStatus.innerHTML = `
            <div style="color: #666; font-size: 14px;">
                <i class="fa-solid fa-info-circle"></i> Esperando selección
            </div>
        `;
    }
    
    const campos = ['nombre', 'direccion', 'precio', 'limpieza', 'comentario', 'horario'];
    campos.forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.value = '';
    });
    
    const accesible = document.getElementById('accesible');
    if (accesible) accesible.checked = false;
}

// Guardar baño nuevo
function guardarBano() {
    const nombre = document.getElementById("nombre")?.value.trim();
    if (!nombre || nombre.length < 2) {
        mostrarNotificacion("Ingresa un nombre válido", "error");
        return;
    }
    
    if (!window.latlngSeleccionada) {
        mostrarNotificacion("Selecciona una ubicación", "error");
        return;
    }
    
    const data = {
        nombre: nombre,
        direccion: document.getElementById("direccion")?.value.trim() || '',
        precio: document.getElementById("precio")?.value || 0,
        limpieza: document.getElementById("limpieza")?.value || 3,
        accesible: document.getElementById("accesible")?.checked || false,
        comentario: document.getElementById("comentario")?.value || '',
        horario: document.getElementById("horario")?.value || '',
        lat: window.latlngSeleccionada.lat,
        lng: window.latlngSeleccionada.lng
    };
    
    const saveBtn = document.querySelector('.sheet-buttons .save');
    const originalText = saveBtn ? saveBtn.innerHTML : 'Guardar';
    if (saveBtn) {
        saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
        saveBtn.disabled = true;
    }
    
    const apiUrl = '/api/agregar-bano/';
    
    fetch(apiUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": getCookie('csrftoken')
        },
        body: JSON.stringify(data)
    })
    .then(res => res.json())
    .then(resp => {
        if (saveBtn) {
            saveBtn.innerHTML = originalText;
            saveBtn.disabled = false;
        }
        
        if (resp.success || resp.ok) {
            mostrarNotificacion('¡Baño registrado!', 'success');
            cancelarBano();
            cargarBanos();
        } else {
            mostrarNotificacion("Error: " + (resp.error || resp.msg || 'Desconocido'), 'error');
        }
    })
    .catch(err => {
        console.error("Error:", err);
        if (saveBtn) {
            saveBtn.innerHTML = originalText;
            saveBtn.disabled = false;
        }
        mostrarNotificacion("Error de conexión", 'error');
    });
}

// Mostrar notificación
function mostrarNotificacion(mensaje, tipo = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: ${esMovil() ? '80px' : '90px'};
        right: 20px;
        background: ${tipo === 'success' ? '#10b981' : tipo === 'error' ? '#ef4444' : '#2196f3'};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 4000;
        animation: slideInRight 0.3s ease;
        max-width: ${esMovil() ? 'calc(100% - 40px)' : '350px'};
        font-weight: 500;
        font-size: 14px;
    `;
    
    notification.innerHTML = mensaje;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 4000);
}

// Obtener CSRF token
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let cookie of cookies) {
            cookie = cookie.trim();
            if (cookie.startsWith(name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Inicializar aplicación
function init() {
    const mapElement = document.getElementById('map');
    if (!mapElement) {
        console.error('Elemento #map no encontrado');
        return;
    }
    
    initMap();
    
    window.abrirPanelAgregar = abrirPanelAgregar;
    window.seleccionarEnMapa = seleccionarEnMapa;
    window.usarMiUbicacion = usarMiUbicacion;
    window.cancelarBano = cancelarBano;
    window.guardarBano = guardarBano;
    window.calcularDistancia = calcularDistancia;
    window.actualizarDistanciasBanos = actualizarDistanciasBanos;
    window.calcularRuta = calcularRuta;
    window.limpiarRuta = limpiarRuta;
    window.abrirEnGoogleMaps = abrirEnGoogleMaps;
    window.compartirRuta = compartirRuta;
    window.mostrarInstrucciones = mostrarInstrucciones;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}