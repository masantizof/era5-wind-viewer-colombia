# Visor de Vientos ERA5 - Colombia

Visor web dinámico de datos de viento del ERA5 (ECMWF) para Colombia, con visualización de partículas animadas similar a Windy.

## Características

- **Visualización de partículas animadas** que muestran la dirección y velocidad del viento
- **Filtro mensual** para explorar promedios multianuales (2010-2025)
- **Controles de animación**: play/pause, velocidad de partículas, opacidad
- **Estadísticas en tiempo real** del mes seleccionado
- **Diseño responsivo** para desktop y móvil
- **Tema oscuro** optimizado para visualización de datos

## Datos

### Fuente
- **Dataset**: ERA5 (ECMWF)
- **Variable**: Viento a 10m (componentes U y V)
- **Período**: 2010-2025 (16 años)
- **Resolución**: 0.25° × 0.25°
- **Cobertura**: Colombia y áreas circundantes

### Procesamiento Estadístico
Los datos representan promedios multianuales mensuales:
- **Componente U**: Promedio de todas las horas de todos los eneros (o el mes correspondiente) de 2010 a 2025
- **Componente V**: Promedio de todas las horas de todos los eneros de 2010 a 2025
- **Velocidad del viento**: Calculada como V = √(Ū² + V̄²)
- **Dirección del viento**: Calculada como θ = atan2(-V̄, -Ū) (convención meteorológica)

**Nota importante**: La velocidad del viento se calcula a partir de los componentes promedio, no como el promedio de las velocidades. Esto es estadísticamente correcto para representar el viento medio.

## Estructura deArchivos

```
wind_viewer/
├── index.html          # Página principal
├── css/
│   └── style.css       # Estilos CSS
├── js/
│   ├── wind-layer.js   # Librería de animación de partículas
│   └── app.js          # Lógica principal de la aplicación
└── data/
    ├── wind_data_full.json    # Datos completos (6 MB)
    ├── wind_metadata.json     # Metadatos
    └── wind_month_XX.json     # Datos por mes (12 archivos)
```

## Formato de Datos JSON

### wind_data_full.json
```json
{
  "header": {
    "type": "era5_wind_10m",
    "title": "ERA5 Wind Speed 10m - Monthly Multianual Averages",
    "grid": {
      "lat": [...],
      "lon": [...],
      "nlat": 87,
      "nlon": 75
    },
    "months": ["Jan", "Feb", ..., "Dec"]
  },
  "data": [
    {
      "month": "Jan",
      "month_es": "Ene",
      "month_number": 1,
      "u": [[...], ...],  // Componente U (m/s)
      "v": [[...], ...],  // Componente V (m/s)
      "speed": [[...], ...],  // Velocidad (m/s)
      "direction": [[...], ...],  // Dirección (grados)
      "stats": {
        "u_mean": -2.5,
        "v_mean": 1.2,
        "speed_mean": 3.42,
        "speed_max": 11.65,
        "speed_min": 0.49
      }
    },
    // ... 11 meses más
  ]
}
```

## Uso

### Ejecutar localmente
```bash
# Instalar dependencias (opcional, para desarrollo)
npm install -g live-server

# Ejecutar servidor local
cd wind_viewer
live-server --port=8080

# O usar Python
python -m http.server 8080
```

### Abrir en navegador
```
http://localhost:8080
```

## Controles

| Control | Función |
|---------|---------|
| **Mes** | Selecciona el mes a visualizar |
| **▶ Play** | Anima a través de todos los meses |
| **⏸ Pause** | Detiene la animación |
| **Velocidad** | Controla la velocidad de las partículas |
| **Opacidad** | Ajusta la transparencia de las partículas |

## Despliegue en GitHub Pages

1. Crear repositorio en GitHub
2. Subir carpeta `wind_viewer`
3. Ir a Settings > Pages
4. Seleccionar rama `main` y carpeta `/ (root)`
5. El sitio estará disponible en: `https://usuario.github.io/repositorio/`

## Servicio de Datos

Los archivos JSON en `/data/` funcionan como servicio de datos estático:

```
GET /data/wind_data_full.json     # Datos completos
GET /data/wind_metadata.json      # Metadatos
GET /data/wind_month_01.json      # Datos de enero
GET /data/wind_month_02.json      # Datos de febrero
...
GET /data/wind_month_12.json      # Datos de diciembre
```

## Tecnologías

- **Leaflet**: Mapas interactivos
- **Wind Layer**: Animación de partículas de viento
- **Vanilla JavaScript**: Sin dependencias pesadas
- **CSS3**: Diseño moderno y responsivo

## Licencia

Datos: ECMWF ERA5 (Open Data)
Código: MIT
