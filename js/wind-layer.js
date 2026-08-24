/**
 * WindLayer — Particle animation for ERA5 wind data on Leaflet
 * Produces flowing trails colored by wind speed on a light basemap.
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
        this._dataReady = false;
        this._rafBound = this._raf.bind(this);

        this.options = {
            particleCount: 4000,
            particleSpeed: 1,
            opacity: 0.9,
            trailLength: 10,
            trailWidth: 1.8,
            fadeAlpha: 0.90,
            colorScale: [
                [0,   [33,  102, 172]],   // steel blue  (light-friendly)
                [2,   [67,  147, 195]],   // medium blue
                [4,   [34,  166, 152]],   // teal
                [6,   [109, 183,  96]],   // green
                [8,   [214, 195,  55]],   // yellow
                [10,  [236, 144,  38]],   // orange
                [13,  [214,  64,  48]],   // red
                [16,  [153,  34,  68]],   // dark crimson
            ],
            ...options
        };

        this.init();
    }

    /* ===== lifecycle ===== */

    init() {
        this.canvas = document.createElement('canvas');
        Object.assign(this.canvas.style, {
            position: 'absolute', top: '0', left: '0',
            pointerEvents: 'none', zIndex: '600'
        });
        this.map.getContainer().appendChild(this.canvas);
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.map.on('move zoom resize', () => this.resize());
    }

    resize() {
        const s = this.map.getSize();
        this.canvas.width = s.x;
        this.canvas.height = s.y;
        this.ctx.clearRect(0, 0, s.x, s.y);
    }

    destroy() {
        this.pause();
        if (this.canvas?.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    }

    /* ===== data ===== */

    setData(data) {
        this.windData = data;
        this._dataReady = true;
        this._buildIndex();
        this._spawnParticles(true);
    }

    setSpeed(s)  { this.options.particleSpeed = s; }
    setOpacity(o) { this.options.opacity = o; }

    /* ===== bilinear interpolation ===== */

    _buildIndex() {
        if (!this.windData) return;
        this._lats = this.windData.lat.slice();
        this._lons = this.windData.lon.slice();
    }

    _bilinear(field, lat, lon) {
        const { _lats: lats, _lons: lons } = this;

        let j0 = 0;
        for (let i = 0; i < lats.length - 1; i++) {
            if (lat >= lats[i + 1]) { j0 = i; break; }
        }
        let j1 = Math.min(j0 + 1, lats.length - 1);
        let fy = (j0 === j1) ? 0 : (lats[j0] - lat) / (lats[j0] - lats[j1]);
        fy = Math.max(0, Math.min(1, fy));

        let i0 = 0;
        for (let i = 0; i < lons.length - 1; i++) {
            if (lon >= lons[i] && lon < lons[i + 1]) { i0 = i; break; }
            if (lon >= lons[i]) i0 = i;
        }
        let i1 = Math.min(i0 + 1, lons.length - 1);
        let fx = (i0 === i1) ? 0 : (lon - lons[i0]) / (lons[i1] - lons[i0]);
        fx = Math.max(0, Math.min(1, fx));

        const v00 = field[j0]?.[i0] ?? 0;
        const v10 = field[j0]?.[i1] ?? 0;
        const v01 = field[j1]?.[i0] ?? 0;
        const v11 = field[j1]?.[i1] ?? 0;

        return v00 * (1 - fx) * (1 - fy) +
               v10 * fx * (1 - fy) +
               v01 * (1 - fx) * fy +
               v11 * fx * fy;
    }

    getWindAt(lat, lon) {
        if (!this.windData) return { u: 0, v: 0 };
        return {
            u: this._bilinear(this.windData.u, lat, lon),
            v: this._bilinear(this.windData.v, lat, lon)
        };
    }

    /* ===== particles ===== */

    _spawnParticles(force) {
        if (!this.windData) return;
        const bounds = this.map.getBounds();
        const pad = 0.5;
        const s = bounds.getSouth() - pad;
        const n = bounds.getNorth() + pad;
        const w = bounds.getWest()  - pad;
        const e = bounds.getEast()  + pad;

        const count = force ? this.options.particleCount : this.particles.length;
        if (force) this.particles = [];
        for (let i = 0; i < count; i++) {
            this.particles.push(this._makeParticle(s, n, w, e));
        }
    }

    _makeParticle(s, n, w, e) {
        const lat = s + Math.random() * (n - s);
        const lon = w + Math.random() * (e - w);
        return { lat, lon, age: 0, maxAge: 40 + Math.random() * 80, trail: [] };
    }

    /* ===== colour ===== */

    _color(speed) {
        const cs = this.options.colorScale;
        for (let i = 0; i < cs.length - 1; i++) {
            const [s0, c0] = cs[i];
            const [s1, c1] = cs[i + 1];
            if (speed >= s0 && speed <= s1) {
                const t = (speed - s0) / (s1 - s0);
                return `rgb(${Math.round(c0[0] + (c1[0] - c0[0]) * t)},` +
                             `${Math.round(c0[1] + (c1[1] - c0[1]) * t)},` +
                             `${Math.round(c0[2] + (c1[2] - c0[2]) * t)})`;
            }
        }
        const last = cs[cs.length - 1][1];
        return `rgb(${last[0]},${last[1]},${last[2]})`;
    }

    /* ===== drawing ===== */

    draw() {
        if (!this.ctx || !this._dataReady) return;

        const { ctx, canvas, options } = this;

        // fade previous frame for trail effect
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = `rgba(0,0,0,${1 - options.fadeAlpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';

        const speed = options.particleSpeed;
        const bounds = this.map.getBounds();
        const pad = 1;
        const sB = bounds.getSouth() - pad;
        const nB = bounds.getNorth() + pad;
        const wB = bounds.getWest()  - pad;
        const eB = bounds.getEast()  + pad;

        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];

            const wind = this.getWindAt(p.lat, p.lon);
            const spd = Math.sqrt(wind.u * wind.u + wind.v * wind.v);

            // record trail point
            const pt = this.map.latLngToContainerPoint([p.lat, p.lon]);
            p.trail.push({ x: pt.x, y: pt.y, spd });
            if (p.trail.length > options.trailLength) p.trail.shift();

            // draw trail line
            if (p.trail.length > 1) {
                const alpha = 1 - p.age / p.maxAge;
                for (let t = 1; t < p.trail.length; t++) {
                    const a = p.trail[t - 1];
                    const b = p.trail[t];
                    const seg = t / p.trail.length;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.strokeStyle = this._color(b.spd);
                    ctx.globalAlpha = alpha * seg * options.opacity;
                    ctx.lineWidth = options.trailWidth * seg;
                    ctx.stroke();
                }
            }

            // advance (degrees per frame)
            const dt = 0.008 * speed;
            p.lon += wind.u * dt;
            p.lat += wind.v * dt;
            p.age++;

            // respawn if expired or out of view
            if (p.age > p.maxAge || p.lat < sB || p.lat > nB || p.lon < wB || p.lon > eB) {
                Object.assign(p, this._makeParticle(sB, nB, wB, eB));
            }
        }

        ctx.globalAlpha = 1;
    }

    /* ===== animation loop ===== */

    _raf() {
        if (!this.isPlaying) return;
        this.draw();
        this.animationId = requestAnimationFrame(this._rafBound);
    }

    play() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this._raf();
    }

    pause() {
        this.isPlaying = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = WindLayer;
}
