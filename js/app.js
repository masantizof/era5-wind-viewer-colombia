/**
 * ERA5 Wind Viewer — Main Application (v4)
 * - Month filter syncs with regional wind rose + charts
 * - Hillshade / light basemap toggle
 * - Chart image export (PNG download)
 * - Monthly dataset download (12 JSON files)
 */

/* ===== state ===== */
let map;
let windLayer;
let currentMonth = 0;
let windData = null;
let regionData = null;
let selectedRegion = null;
let basemapMode = 'hillshade'; // 'light' | 'hillshade'

/* ===== basemaps ===== */
const BASEMAPS = {
    light: {
        url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
        attr: '&copy; OSM &copy; CARTO'
    },
    hillshade: {
        // ESRI World Hillshade — good terrain relief
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
        attr: '&copy; ESRI'
    }
};

/* ===== debug ===== */
function debug(msg) {
    console.log('[WindViewer]', msg);
    const el = document.getElementById('debug-log');
    if (el) el.textContent += msg + '\n';
}

/* ===== Colombia ===== */
const COLOMBIA_BOUNDS = L.latLngBounds(
    L.latLng(-4.8, -79.5),
    L.latLng(13.8, -66.0)
);

/* ===== map ===== */
let currentBasemapLayer = null;

function initMap() {
    debug('Initializing map...');
    map = L.map('map', {
        center: [4.5, -72],
        zoom: 6,
        minZoom: 5,
        maxZoom: 12,
        zoomControl: true,
        maxBounds: COLOMBIA_BOUNDS.pad(0.5),
        maxBoundsViscosity: 0.8
    });

    setBasemap('hillshade');

    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    map.on('mousemove', e => {
        document.getElementById('coords-display').textContent =
            `${e.latlng.lat.toFixed(4)}°, ${e.latlng.lng.toFixed(4)}°`;
    });
    debug('Map ready');
}

function setBasemap(mode) {
    if (currentBasemapLayer) {
        map.removeLayer(currentBasemapLayer);
    }
    const cfg = BASEMAPS[mode];
    currentBasemapLayer = L.tileLayer(cfg.url, {
        attribution: cfg.attr,
        maxZoom: 19
    }).addTo(map);
    basemapMode = mode;

    // update button states
    document.querySelectorAll('.basemap-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
}

/* ===== data loading ===== */
async function loadWindData() {
    try {
        showLoading(true);
        debug('Fetching wind_data_full.json...');
        const resp = await fetch('data/wind_data_full.json');
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        windData = await resp.json();
        debug('Wind data loaded (' + windData.data.length + ' months)');

        windLayer = new WindLayer(map, {
            particleCount: 4000,
            particleSpeed: 1,
            opacity: 0.9
        });

        updateWindData(0);
        windLayer.play();
        document.getElementById('play-btn').disabled = true;
        document.getElementById('pause-btn').disabled = false;

        debug('Wind animation running');
        showLoading(false);

    } catch (err) {
        debug('ERROR: ' + err.message);
        console.error('Error loading wind data:', err);
        const overlay = document.getElementById('loading-overlay');
        overlay.innerHTML = `
            <div style="text-align:center;padding:2rem;max-width:500px">
                <h2 style="color:#d32f2f;margin-bottom:1rem">Error al cargar datos</h2>
                <p style="color:#546e7a;margin-bottom:1rem">${err.message}</p>
                <p style="color:#78909c;font-size:0.85rem">
                    Abra la pagina desde:<br>
                    <code style="background:#eceff1;padding:4px 8px;border-radius:4px">
                        http://localhost:8080
                    </code>
                </p>
            </div>`;
    }
}

async function loadRegionData() {
    try {
        debug('Fetching regions_wind_data.json...');
        const resp = await fetch('data/regions_wind_data.json');
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        regionData = await resp.json();
        debug('Region data loaded (' + Object.keys(regionData.regions).length + ' regions)');

        const sel = document.getElementById('region-select');
        for (const name of Object.keys(regionData.regions)) {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            sel.appendChild(opt);
        }
    } catch (err) {
        debug('Region data not available: ' + err.message);
        console.warn('Regional data unavailable:', err);
    }
}

/* ===== wind data update ===== */
function updateWindData(monthIndex) {
    if (!windData || !windData.data[monthIndex]) return;
    const m = windData.data[monthIndex];

    windLayer.setData({
        lat: windData.header.grid.lat,
        lon: windData.header.grid.lon,
        u: m.u,
        v: m.v
    });

    currentMonth = monthIndex;

    // sync regional panel if a region is selected
    if (selectedRegion) {
        updateRegionalForMonth(monthIndex);
    }

    // sync the regional month selector if it exists
    const regMonthSel = document.getElementById('region-month-select');
    if (regMonthSel) {
        regMonthSel.value = monthIndex;
    }
}

/* ===== region panel ===== */
const charts = new RegionalCharts();
const windRose = null; // will create per canvas

function showRegion(regionName) {
    if (!regionData || !regionData.regions[regionName]) return;
    selectedRegion = regionName;
    const r = regionData.regions[regionName];

    // show sections
    ['region-info', 'wind-rose-section', 'speed-chart-section',
     'component-chart-section', 'calm-section',
     'region-month-group', 'export-section'].forEach(id => {
        document.getElementById(id).style.display = '';
    });

    // show region download button
    document.getElementById('download-region-btn').style.display = '';

    // summary (annual)
    const a = r.annual;
    document.getElementById('region-summary').innerHTML = `
        <div class="region-title">${regionName}</div>
        <div class="region-stat">
            <span>Puntos de grilla</span><span>${r.grid_points}</span>
        </div>
        <div class="region-stat">
            <span>V media anual (escalar)</span><span>${a.scalar_mean.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>V media anual (vectorial)</span><span>${a.vector_mean.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>V max mensual</span><span>${a.speed_max_of_monthly_max.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>V min mensual</span><span>${a.speed_min_of_monthly_min.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>U medio</span><span>${a.u_mean.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>V medio</span><span>${a.v_mean.toFixed(2)} m/s</span>
        </div>
        <div class="region-stat">
            <span>Direccion resultante</span><span>${a.resultant_direction.toFixed(0)}&deg;</span>
        </div>`;

    // update for current month
    updateRegionalForMonth(currentMonth);
}

function updateRegionalForMonth(monthIdx) {
    if (!selectedRegion || !regionData) return;
    const r = regionData.regions[selectedRegion];
    if (!r) return;

    const monthName = regionData.months[monthIdx];

    // wind rose — use monthly rose if available
    const roseCanvas = document.getElementById('wind-rose-canvas');
    const rose = new WindRose(roseCanvas);

    if (r.monthly_roses && r.monthly_roses[monthIdx]) {
        const mr = r.monthly_roses[monthIdx];
        rose.draw(
            mr.rose,
            mr.direction_frequency_pct,
            `${selectedRegion} — ${monthName}`,
            regionData.speed_bins,
            regionData.direction_labels
        );
    } else {
        // fallback to climatological
        rose.draw(
            r.wind_rose,
            r.direction_frequency_pct,
            `${selectedRegion} — Climatologico`,
            regionData.speed_bins,
            regionData.direction_labels
        );
    }

    // speed chart with highlight
    const speedCanvas = document.getElementById('speed-chart-canvas');
    charts.drawSpeedChart(speedCanvas, r.monthly, monthIdx);

    // component chart with highlight
    const compCanvas = document.getElementById('component-chart-canvas');
    charts.drawComponentChart(compCanvas, r.monthly, monthIdx);

    // direction frequency from current month
    const freqCanvas = document.getElementById('freq-chart-canvas');
    let dirFreq;
    if (r.monthly_roses && r.monthly_roses[monthIdx]) {
        dirFreq = r.monthly_roses[monthIdx].direction_frequency_pct;
    } else {
        dirFreq = r.direction_frequency_pct;
    }
    charts.drawDirectionFrequency(freqCanvas, dirFreq, regionData.direction_labels);
}

function hideRegion() {
    selectedRegion = null;
    ['region-info', 'wind-rose-section', 'speed-chart-section',
     'component-chart-section', 'calm-section',
     'region-month-group', 'export-section'].forEach(id => {
        document.getElementById(id).style.display = 'none';
    });

    document.getElementById('download-region-btn').style.display = 'none';
}

/* ===== image export ===== */
function exportCanvas(canvasId, filename) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = filename || `${canvasId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function exportAllCharts() {
    const region = selectedRegion || 'all';
    const month = regionData ? regionData.months[currentMonth] : 'all';
    exportCanvas('wind-rose-canvas', `rosa_${region}_${month}.png`);
    setTimeout(() => exportCanvas('speed-chart-canvas', `velocidad_${region}_${month}.png`), 200);
    setTimeout(() => exportCanvas('component-chart-canvas', `componentes_${region}_${month}.png`), 400);
    setTimeout(() => exportCanvas('freq-chart-canvas', `frecuencia_${region}_${month}.png`), 600);
}

/* ===== dataset downloads ===== */
async function downloadMonthlyJSON(monthIdx) {
    if (!windData || !windData.data[monthIdx]) return;
    const monthName = windData.data[monthIdx].month_es;
    const blob = new Blob([JSON.stringify(windData.data[monthIdx], null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = `era5_viento_colombia_${String(monthIdx + 1).padStart(2, '0')}_${monthName}.json`;
    link.href = URL.createObjectURL(blob);
    link.click();
    URL.revokeObjectURL(link.href);
}

async function downloadRegionJSON() {
    if (!regionData || !selectedRegion) return;
    const r = regionData.regions[selectedRegion];
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = `region_${selectedRegion.toLowerCase()}_viento.json`;
    link.href = URL.createObjectURL(blob);
    link.click();
    URL.revokeObjectURL(link.href);
}

async function downloadAllMonths() {
    for (let i = 0; i < 12; i++) {
        setTimeout(() => downloadMonthlyJSON(i), i * 300);
    }
}

/* ===== loading ===== */
function showLoading(show) {
    document.getElementById('loading-overlay')
        .classList.toggle('hidden', !show);
}

/* ===== wind hover tooltip ===== */
function initWindTooltip() {
    const tooltip = document.getElementById('wind-tooltip');
    if (!tooltip) return;

    const DIR_LABELS = ['N','NNE','NE','ENE','E','ESE','SE','SSE',
                        'S','SSW','SW','WSW','W','WNW','NW','NNW'];

    map.on('mousemove', e => {
        if (!windLayer || !windLayer._dataReady) {
            tooltip.style.opacity = '0';
            return;
        }
        const { lat, lng } = e.latlng;
        const { u, v } = windLayer.getWindAt(lat, lng);
        const speed = Math.sqrt(u * u + v * v);
        const dir = (Math.degrees(Math.atan2(-u, -v)) + 360) % 360;
        const sector = Math.round(dir / 22.5) % 16;

        tooltip.innerHTML =
            `<strong>${speed.toFixed(1)} m/s</strong> &nbsp;` +
            `${DIR_LABELS[sector]} (${dir.toFixed(0)}&deg;)` +
            `<br><span style="opacity:0.7">U=${u.toFixed(2)} V=${v.toFixed(2)}</span>`;
        tooltip.style.opacity = '1';

        const pt = map.latLngToContainerPoint(e.latlng);
        const container = map.getContainer();
        const maxLeft = container.offsetWidth - tooltip.offsetWidth - 12;
        const maxTop = container.offsetHeight - tooltip.offsetHeight - 12;
        tooltip.style.left = Math.min(pt.x + 14, maxLeft) + 'px';
        tooltip.style.top = Math.min(pt.y + 14, maxTop) + 'px';
    });

    map.on('mouseout', () => { tooltip.style.opacity = '0'; });
}

/* ===== right sidebar resize + collapse ===== */
function initSidebarResize() {
    const sidebar = document.querySelector('.sidebar-right');
    const handle = document.getElementById('sidebar-resize-handle');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    const container = document.querySelector('.container');

    if (!sidebar || !handle || !collapseBtn) return;

    let isResizing = false;
    let startX, startWidth;

    handle.addEventListener('mousedown', e => {
        isResizing = true;
        startX = e.clientX;
        startWidth = sidebar.offsetWidth;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        e.preventDefault();
    });

    document.addEventListener('mousemove', e => {
        if (!isResizing) return;
        const dx = startX - e.clientX; // drag left = wider
        const newWidth = Math.max(260, Math.min(520, startWidth + dx));
        sidebar.style.width = newWidth + 'px';
        map.invalidateSize();
    });

    document.addEventListener('mouseup', () => {
        if (isResizing) {
            isResizing = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        }
    });

    // collapse/expand
    let isCollapsed = false;
    collapseBtn.addEventListener('click', () => {
        isCollapsed = !isCollapsed;
        sidebar.classList.toggle('collapsed', isCollapsed);
        collapseBtn.textContent = isCollapsed ? '◀' : '▶';
        collapseBtn.title = isCollapsed ? 'Expandir panel' : 'Colapsar panel';
        setTimeout(() => map.invalidateSize(), 300);
    });
}

/* ===== controls ===== */
function initControls() {
    // play / pause
    document.getElementById('play-btn').addEventListener('click', () => {
        if (windLayer) windLayer.play();
        document.getElementById('play-btn').disabled = true;
        document.getElementById('pause-btn').disabled = false;
    });

    document.getElementById('pause-btn').addEventListener('click', () => {
        if (windLayer) windLayer.pause();
        document.getElementById('play-btn').disabled = false;
        document.getElementById('pause-btn').disabled = true;
    });

    // speed
    document.getElementById('speed-slider').addEventListener('input', e => {
        const v = parseFloat(e.target.value);
        document.getElementById('speed-value').textContent = v.toFixed(1) + 'x';
        if (windLayer) windLayer.setSpeed(v);
    });

    // opacity
    document.getElementById('opacity-slider').addEventListener('input', e => {
        const v = parseFloat(e.target.value);
        document.getElementById('opacity-value').textContent = v.toFixed(1);
        if (windLayer) windLayer.setOpacity(v);
    });

    // basemap toggle
    document.querySelectorAll('.basemap-btn').forEach(btn => {
        btn.addEventListener('click', () => setBasemap(btn.dataset.mode));
    });

    // region selector (right sidebar)
    document.getElementById('region-select').addEventListener('change', e => {
        if (e.target.value) showRegion(e.target.value);
        else hideRegion();
    });

    // region month selector (right sidebar — controls the animation month)
    const regMonthSel = document.getElementById('region-month-select');
    if (regMonthSel) {
        regMonthSel.addEventListener('change', e => {
            const monthIdx = parseInt(e.target.value);
            updateWindData(monthIdx);
        });
    }

    // export buttons
    document.getElementById('export-all-btn').addEventListener('click', exportAllCharts);
    document.getElementById('export-rose-btn').addEventListener('click', () => {
        const r = selectedRegion || 'rosa';
        const m = regionData ? regionData.months[currentMonth] : '';
        exportCanvas('wind-rose-canvas', `rosa_${r}_${m}.png`);
    });
    document.getElementById('export-speed-btn').addEventListener('click', () => {
        const r = selectedRegion || 'velocidad';
        const m = regionData ? regionData.months[currentMonth] : '';
        exportCanvas('speed-chart-canvas', `velocidad_${r}_${m}.png`);
    });
    document.getElementById('export-comp-btn').addEventListener('click', () => {
        const r = selectedRegion || 'componentes';
        const m = regionData ? regionData.months[currentMonth] : '';
        exportCanvas('component-chart-canvas', `componentes_${r}_${m}.png`);
    });

    // download buttons
    document.getElementById('download-month-btn').addEventListener('click', () => {
        downloadMonthlyJSON(currentMonth);
    });
    document.getElementById('download-all-months-btn').addEventListener('click', downloadAllMonths);
    document.getElementById('download-region-btn').addEventListener('click', downloadRegionJSON);
}

/* ===== boot ===== */
document.addEventListener('DOMContentLoaded', () => {
    // Math polyfill for degrees
    if (!Math.degrees) Math.degrees = r => r * 180 / Math.PI;

    debug('DOM ready. Booting v4...');
    initMap();
    initControls();
    initWindTooltip();
    initSidebarResize();
    loadWindData();
    loadRegionData();
});
