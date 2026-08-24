/**
 * Wind Layer - Simple particle animation for wind data
 * Based on wind-layer concept for Leaflet
 */

class WindLayer {
    constructor(map, options = {}) {
        this.map = map;
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.windData = null;
        this.animationId = null;
        this.isPlaying = false;
        
        // Options
        this.options = {
            particleCount: 3000,
            particleSpeed: 1,
            opacity: 0.7,
            colorScale: [
                [0, '#0000ff'],      // 0 m/s - blue
                [3, '#00ccff'],      // 3 m/s - cyan
                [6, '#00ff00'],      // 6 m/s - green
                [9, '#ffff00'],      // 9 m/s - yellow
                [12, '#ff0000']      // 12+ m/s - red
            ],
            ...options
        };
        
        this.init();
    }
    
    init() {
        // Create canvas overlay
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '1000';
        
        // Insert canvas into map container
        const mapContainer = this.map.getContainer();
        mapContainer.appendChild(this.canvas);
        
        this.ctx = this.canvas.getContext('2d');
        
        // Set canvas size
        this.resize();
        
        // Add resize listener
        window.addEventListener('resize', () => this.resize());
        
        // Add move/zoom listeners
        this.map.on('move', () => this.draw());
        this.map.on('zoom', () => this.draw());
    }
    
    resize() {
        const size = this.map.getSize();
        this.canvas.width = size.x;
        this.canvas.height = size.y;
        this.draw();
    }
    
    setData(data) {
        this.windData = data;
        this.initParticles();
        this.draw();
    }
    
    setSpeed(speed) {
        this.options.particleSpeed = speed;
    }
    
    setOpacity(opacity) {
        this.options.opacity = opacity;
    }
    
    initParticles() {
        this.particles = [];
        
        if (!this.windData) return;
        
        const bounds = this.map.getBounds();
        
        for (let i = 0; i < this.options.particleCount; i++) {
            this.particles.push(this.createParticle(bounds));
        }
    }
    
    createParticle(bounds) {
        const lat = bounds.getSouth() + Math.random() * (bounds.getNorth() - bounds.getSouth());
        const lng = bounds.getWest() + Math.random() * (bounds.getEast() - bounds.getWest());
        
        return {
            lat: lat,
            lng: lng,
            age: Math.random() * 50,
            maxAge: 50 + Math.random() * 50,
            x: 0,
            y: 0
        };
    }
    
    getWindAt(lat, lng) {
        if (!this.windData) return { u: 0, v: 0 };
        
        const { lat: gridLat, lon: gridLon, u, v } = this.windData;
        
        // Find nearest grid point
        let latIdx = 0;
        let minLatDiff = Math.abs(gridLat[0] - lat);
        
        for (let i = 1; i < gridLat.length; i++) {
            const diff = Math.abs(gridLat[i] - lat);
            if (diff < minLatDiff) {
                minLatDiff = diff;
                latIdx = i;
            }
        }
        
        let lonIdx = 0;
        let minLonDiff = Math.abs(gridLon[0] - lng);
        
        for (let i = 1; i < gridLon.length; i++) {
            const diff = Math.abs(gridLon[i] - lng);
            if (diff < minLonDiff) {
                minLonDiff = diff;
                lonIdx = i;
            }
        }
        
        return {
            u: u[latIdx][lonIdx],
            v: v[latIdx][lonIdx]
        };
    }
    
    getColor(speed) {
        const scale = this.options.colorScale;
        
        for (let i = scale.length - 1; i >= 0; i--) {
            if (speed >= scale[i][0]) {
                return scale[i][1];
            }
        }
        
        return scale[0][1];
    }
    
    draw() {
        if (!this.ctx || !this.windData) return;
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const bounds = this.map.getBounds();
        
        this.particles.forEach(particle => {
            // Update particle position
            const wind = this.getWindAt(particle.lat, particle.lng);
            
            // Convert wind to pixel movement
            const dx = wind.u * this.options.particleSpeed * 0.5;
            const dy = -wind.v * this.options.particleSpeed * 0.5;
            
            // Convert to screen coordinates
            const point = this.map.latLngToContainerPoint([particle.lat, particle.lng]);
            
            // Update age
            particle.age++;
            
            // Reset particle if too old or out of bounds
            if (particle.age > particle.maxAge || 
                !bounds.contains([particle.lat, particle.lng])) {
                Object.assign(particle, this.createParticle(bounds));
                return;
            }
            
            // Draw particle trail
            const speed = Math.sqrt(wind.u * wind.u + wind.v * wind.v);
            const color = this.getColor(speed);
            
            this.ctx.beginPath();
            this.ctx.arc(point.x, point.y, 1.5, 0, Math.PI * 2);
            this.ctx.fillStyle = color;
            this.ctx.globalAlpha = this.options.opacity * (1 - particle.age / particle.maxAge);
            this.ctx.fill();
            
            // Update position
            particle.lat += dy * 0.01;
            particle.lng += dx * 0.01;
        });
        
        this.ctx.globalAlpha = 1;
    }
    
    animate() {
        if (!this.isPlaying) return;
        
        this.draw();
        this.animationId = requestAnimationFrame(() => this.animate());
    }
    
    play() {
        this.isPlaying = true;
        this.animate();
    }
    
    pause() {
        this.isPlaying = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
    
    destroy() {
        this.pause();
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
    }
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = WindLayer;
}
