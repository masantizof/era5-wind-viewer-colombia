/**
 * WindRose — Canvas polar diagram for wind data
 * Supports both climatological (pooled) and per-month roses.
 */

class WindRose {
    constructor(canvas) {
        this.canvas = canvas;
        this.colors = [
            '#4393c3',  // 0-2  light blue
            '#22a698',  // 2-4  teal
            '#6db760',  // 4-6  green
            '#d6c337',  // 6-8  yellow
            '#ec9026',  // 8-10 orange
            '#d64030',  // 10+  red
        ];
        this.font = "'Segoe UI', sans-serif";
    }

    draw(roseData, dirFreq, title, speedLabels, dirLabels) {
        const ctx = this.canvas.getContext('2d');
        const W = this.canvas.width;
        const H = this.canvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);

        const cx = W / 2;
        const cy = H / 2 + 4;
        const maxR = Math.min(cx, cy) - 30;
        const nDir = dirLabels.length;     // 16
        const nSpeed = speedLabels.length; // 6

        // find max percentage across all cells
        let maxPct = 0;
        for (let d = 0; d < nDir; d++) {
            for (let s = 0; s < nSpeed; s++) {
                if (roseData[d][s] > maxPct) maxPct = roseData[d][s];
            }
        }
        // nice rounding
        const ringStep = maxPct > 0 ? Math.ceil(maxPct / 5) * 5 / 5 : 2;
        const nRings = Math.ceil(maxPct / ringStep) + 1;
        const maxVal = nRings * ringStep;

        // ── grid rings ────────────────────────────────────────────────
        ctx.strokeStyle = '#e0e4e8';
        ctx.lineWidth = 0.6;
        ctx.font = `8px ${this.font}`;
        ctx.fillStyle = '#90a4ae';
        ctx.textAlign = 'center';

        for (let r = 1; r <= nRings; r++) {
            const radius = (r / nRings) * maxR;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();
            // label
            ctx.fillText((r * ringStep).toFixed(0) + '%', cx + 2, cy - radius + 9);
        }

        // ── direction lines ───────────────────────────────────────────
        for (let d = 0; d < nDir; d++) {
            const angle = (d * 2 * Math.PI) / nDir - Math.PI / 2;
            ctx.strokeStyle = '#e0e4e8';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + maxR * Math.cos(angle), cy + maxR * Math.sin(angle));
            ctx.stroke();
        }

        // ── stacked petals ────────────────────────────────────────────
        const sectorAngle = (2 * Math.PI) / nDir;
        const halfSector = sectorAngle / 2 * 0.88; // slight gap

        for (let d = 0; d < nDir; d++) {
            const centerAngle = (d * 2 * Math.PI) / nDir - Math.PI / 2;
            let accumR = 0;

            for (let s = 0; s < nSpeed; s++) {
                const pct = roseData[d][s];
                if (pct <= 0) continue;
                const innerR = accumR;
                const outerR = accumR + (pct / maxVal) * maxR;
                accumR = outerR;

                ctx.fillStyle = this.colors[s];
                ctx.beginPath();
                ctx.moveTo(
                    cx + innerR * Math.cos(centerAngle - halfSector),
                    cy + innerR * Math.sin(centerAngle - halfSector)
                );
                ctx.lineTo(
                    cx + outerR * Math.cos(centerAngle - halfSector),
                    cy + outerR * Math.sin(centerAngle - halfSector)
                );
                ctx.arc(cx, cy, outerR, centerAngle - halfSector, centerAngle + halfSector);
                ctx.lineTo(
                    cx + innerR * Math.cos(centerAngle + halfSector),
                    cy + innerR * Math.sin(centerAngle + halfSector)
                );
                ctx.arc(cx, cy, innerR, centerAngle + halfSector, centerAngle - halfSector, true);
                ctx.closePath();
                ctx.fill();
            }
        }

        // ── direction labels ──────────────────────────────────────────
        ctx.fillStyle = '#37474f';
        ctx.font = `bold 9px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let d = 0; d < nDir; d++) {
            const angle = (d * 2 * Math.PI) / nDir - Math.PI / 2;
            const lr = maxR + 14;
            ctx.fillText(dirLabels[d], cx + lr * Math.cos(angle), cy + lr * Math.sin(angle));
        }

        // ── center label ──────────────────────────────────────────────
        ctx.fillStyle = '#1565c0';
        ctx.font = `bold 10px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Calm', cx, cy - 4);

        // find calm % (speed bin 0 for N dir = first entry in 0-2 bin is not calm)
        // calm is the 0-2 bin
        let calmSum = 0;
        for (let d = 0; d < nDir; d++) calmSum += roseData[d][0];
        ctx.font = `9px ${this.font}`;
        ctx.fillText(`${(calmSum * 0.15).toFixed(1)}%`, cx, cy + 8);

        // ── title ─────────────────────────────────────────────────────
        if (title) {
            ctx.fillStyle = '#1a1a2e';
            ctx.font = `bold 11px ${this.font}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(title, cx, 4);
        }

        // ── legend ────────────────────────────────────────────────────
        const lx = 8;
        const ly = H - 16;
        ctx.font = `8px ${this.font}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        for (let s = 0; s < nSpeed; s++) {
            const x = lx + s * 42;
            ctx.fillStyle = this.colors[s];
            ctx.fillRect(x, ly - 5, 8, 10);
            ctx.fillStyle = '#546e7a';
            ctx.fillText(speedLabels[s], x + 10, ly);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = WindRose;
}
