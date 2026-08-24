/**
 * ERA5 Wind Viewer - Main Application
 */

// Global variables
let map;
let windLayer;
let currentMonth = 0;
let windData = null;
let isPlaying = false;
let animationInterval = null;

// Initialize map
function initMap() {
    // Create map centered on Colombia
    map = L.map('map', {
        center: [4.5, -72],  // Colombia center
        zoom: 6,
        minZoom: 3,
        maxZoom: 12,
        zoomControl: true
    });
    
    // Add base layer (dark theme for better wind visualization)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CARTO',
        maxZoom: 19
    }).addTo(map);
    
    // Add scale
    L.control.scale({
        imperial: false,
        position: 'bottomleft'
    }).addTo(map);
    
    // Add coordinates display
    map.on('mousemove', function(e) {
        document.getElementById('coords-display').innerHTML = 
            `${e.latlng.lat.toFixed(4)}°, ${e.latlng.lng.toFixed(4)}°`;
    });
}

// Load wind data
async function loadWindData() {
    try {
        showLoading(true);
        
        // Load full dataset
        const response = await fetch('data/wind_data_full.json');
        windData = await response.json();
        
        // Initialize wind layer
        windLayer = new WindLayer(map, {
            particleCount: 3000,
            particleSpeed: 1,
            opacity: 0.7
        });
        
        // Set initial data
        updateWindData(0);
        
        showLoading(false);
        console.log('Wind data loaded successfully');
        
    } catch (error) {
        console.error('Error loading wind data:', error);
        showLoading(false);
        alert('Error al cargar los datos. Por favor, intente de nuevo.');
    }
}

// Update wind data for selected month
function updateWindData(monthIndex) {
    if (!windData || !windData.data[monthIndex]) return;
    
    const monthData = windData.data[monthIndex];
    
    // Update wind layer
    windLayer.setData({
        lat: windData.header.grid.lat,
        lon: windData.header.grid.lon,
        u: monthData.u,
        v: monthData.v
    });
    
    // Update statistics
    updateStatistics(monthData);
    
    // Update current month
    currentMonth = monthIndex;
}

// Update statistics panel
function updateStatistics(monthData) {
    const statsContent = document.getElementById('stats-content');
    
    statsContent.innerHTML = `
        <div class="stat-item">
            <span class="stat-label">Mes:</span>
            <span class="stat-value">${monthData.month_es} (${monthData.month_number}/12)</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Velocidad media:</span>
            <span class="stat-value">${monthData.stats.speed_mean.toFixed(2)} m/s</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Velocidad máxima:</span>
            <span class="stat-value">${monthData.stats.speed_max.toFixed(2)} m/s</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Velocidad mínima:</span>
            <span class="stat-value">${monthData.stats.speed_min.toFixed(2)} m/s</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Componente U media:</span>
            <span class="stat-value">${monthData.stats.u_mean.toFixed(2)} m/s</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Componente V media:</span>
            <span class="stat-value">${monthData.stats.v_mean.toFixed(2)} m/s</span>
        </div>
    `;
}

// Show/hide loading overlay
function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (show) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

// Play animation through months
function startAnimation() {
    if (isPlaying) return;
    
    isPlaying = true;
    document.getElementById('play-btn').disabled = true;
    document.getElementById('pause-btn').disabled = false;
    
    animationInterval = setInterval(() => {
        currentMonth = (currentMonth + 1) % 12;
        document.getElementById('month-select').value = currentMonth;
        updateWindData(currentMonth);
    }, 2000);  // Change month every 2 seconds
}

// Stop animation
function stopAnimation() {
    isPlaying = false;
    document.getElementById('play-btn').disabled = false;
    document.getElementById('pause-btn').disabled = true;
    
    if (animationInterval) {
        clearInterval(animationInterval);
        animationInterval = null;
    }
}

// Initialize controls
function initControls() {
    // Month selector
    document.getElementById('month-select').addEventListener('change', function(e) {
        stopAnimation();
        updateWindData(parseInt(e.target.value));
    });
    
    // Play button
    document.getElementById('play-btn').addEventListener('click', startAnimation);
    
    // Pause button
    document.getElementById('pause-btn').addEventListener('click', stopAnimation);
    
    // Speed slider
    document.getElementById('speed-slider').addEventListener('input', function(e) {
        const speed = parseFloat(e.target.value);
        document.getElementById('speed-value').textContent = speed.toFixed(1) + 'x';
        if (windLayer) windLayer.setSpeed(speed);
    });
    
    // Opacity slider
    document.getElementById('opacity-slider').addEventListener('input', function(e) {
        const opacity = parseFloat(e.target.value);
        document.getElementById('opacity-value').textContent = opacity.toFixed(1);
        if (windLayer) windLayer.setOpacity(opacity);
    });
}

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    console.log('Initializing ERA5 Wind Viewer...');
    
    // Initialize map
    initMap();
    
    // Initialize controls
    initControls();
    
    // Load wind data
    loadWindData();
    
    console.log('Application initialized successfully');
});
