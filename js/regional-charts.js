/**
 * RegionalCharts — Draw monthly bar & line charts for a region
 */

class RegionalCharts {
    constructor() {
        this.colors = {
            scalarMean: '#2196f3',
            vectorMean: '#1565c0',
            speedMax:   '#d64030',
            speedMin:   '#90caf9',
            uMean:      '#22a698',
            vMean:      '#ec9026',
            grid:       '#e0e4e8',
            text:       '#37474f',
            bg:         '#ffffff',
            bar:        '#2196f3',
            barMax:     '#d64030',
            barMin:     '#90caf9',
        };
        this.font = "'Segoe UI', sans-serif";
    }

    /* ─── speed statistics bar chart ──────────────────────────────────── */
    drawSpeedChart(canvas, monthlyData, highlightMonth) {
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, W, H);

        const pad = { top: 28, right: 12, bottom: 32, left: 38 };
        const chartW = W - pad.left - pad.right;
        const chartH = H - pad.top - pad.bottom;

        const months = monthlyData.map(m => m.month);
        const scalarMeans = monthlyData.map(m => m.scalar_mean);
        const maxes = monthlyData.map(m => m.speed_max);
        const mins = monthlyData.map(m => m.speed_min);

        const allVals = [...scalarMeans, ...maxes, ...mins];
        const yMax = Math.ceil(Math.max(...allVals) + 1);
        const n = months.length;

        // grid
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 0.5;
        ctx.font = `9px ${this.font}`;
        ctx.fillStyle = this.colors.text;
        ctx.textAlign = 'right';

        const nGridY = 5;
        for (let g = 0; g <= nGridY; g++) {
            const val = (yMax * g / nGridY);
            const y = pad.top + chartH - (val / yMax) * chartH;
            ctx.beginPath();
            ctx.moveTo(pad.left, y);
            ctx.lineTo(W - pad.right, y);
            ctx.stroke();
            ctx.fillText(val.toFixed(1), pad.left - 4, y + 3);
        }

        const barW = chartW / n * 0.5;
        const gap = chartW / n;

        for (let i = 0; i < n; i++) {
            const x = pad.left + gap * i + (gap - barW) / 2;
            const h = (scalarMeans[i] / yMax) * chartH;
            const y = pad.top + chartH - h;

            // highlight selected month
            const isHighlight = (highlightMonth !== undefined && highlightMonth === i);

            // bar
            ctx.fillStyle = isHighlight ? '#1565c0' : this.colors.bar;
            ctx.beginPath();
            ctx.roundRect(x, y, barW, h, [3, 3, 0, 0]);
            ctx.fill();

            // max whisker
            const yMaxPt = pad.top + chartH - (maxes[i] / yMax) * chartH;
            ctx.strokeStyle = this.colors.barMax;
            ctx.lineWidth = isHighlight ? 2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(x + barW / 2, y);
            ctx.lineTo(x + barW / 2, yMaxPt);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + barW / 2 - 3, yMaxPt);
            ctx.lineTo(x + barW / 2 + 3, yMaxPt);
            ctx.stroke();

            // min whisker
            const yMinPt = pad.top + chartH - (mins[i] / yMax) * chartH;
            ctx.strokeStyle = this.colors.barMin;
            ctx.lineWidth = isHighlight ? 2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(x + barW / 2, pad.top + chartH);
            ctx.lineTo(x + barW / 2, yMinPt);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + barW / 2 - 3, yMinPt);
            ctx.lineTo(x + barW / 2 + 3, yMinPt);
            ctx.stroke();

            // month label
            ctx.fillStyle = isHighlight ? '#1a1a2e' : this.colors.text;
            ctx.font = isHighlight ? `bold 9px ${this.font}` : `9px ${this.font}`;
            ctx.textAlign = 'center';
            ctx.fillText(months[i], x + barW / 2, H - pad.bottom + 14);
        }

        // y label
        ctx.save();
        ctx.translate(12, pad.top + chartH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = this.colors.text;
        ctx.font = `10px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('Velocidad (m/s)', 0, 0);
        ctx.restore();

        // title
        ctx.fillStyle = this.colors.text;
        ctx.font = `bold 11px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('Velocidad mensual', W / 2, 16);

        // legend
        const ly = H - 6;
        const lx = pad.left;
        ctx.font = `8px ${this.font}`;
        ctx.textAlign = 'left';
        const legendItems = [
            [this.colors.bar, 'V media'],
            [this.colors.barMax, 'V max'],
            [this.colors.barMin, 'V min'],
        ];
        let lxo = lx;
        for (const [c, t] of legendItems) {
            ctx.fillStyle = c;
            ctx.fillRect(lxo, ly - 6, 8, 6);
            ctx.fillStyle = this.colors.text;
            ctx.fillText(t, lxo + 10, ly);
            lxo += ctx.measureText(t).width + 18;
        }
    }

    /* ─── u/v components line chart ──────────────────────────────────── */
    drawComponentChart(canvas, monthlyData, highlightMonth) {
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, W, H);

        const pad = { top: 28, right: 12, bottom: 32, left: 38 };
        const chartW = W - pad.left - pad.right;
        const chartH = H - pad.top - pad.bottom;

        const months = monthlyData.map(m => m.month);
        const uVals = monthlyData.map(m => m.u_mean);
        const vVals = monthlyData.map(m => m.v_mean);
        const n = months.length;

        const allVals = [...uVals, ...vVals];
        const absMax = Math.max(Math.abs(Math.min(...allVals)), Math.abs(Math.max(...allVals)));
        const yMax = Math.ceil(absMax + 0.5);

        // zero line
        const zeroY = pad.top + chartH / 2;
        ctx.strokeStyle = this.colors.text;
        ctx.lineWidth = 0.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pad.left, zeroY);
        ctx.lineTo(W - pad.right, zeroY);
        ctx.stroke();
        ctx.setLineDash([]);

        // grid
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 0.4;
        ctx.font = `9px ${this.font}`;
        ctx.fillStyle = this.colors.text;
        ctx.textAlign = 'right';

        const nGridY = 4;
        for (let g = -nGridY; g <= nGridY; g++) {
            const val = (yMax * g / nGridY);
            const y = zeroY - (val / yMax) * (chartH / 2);
            if (g !== 0) {
                ctx.beginPath();
                ctx.moveTo(pad.left, y);
                ctx.lineTo(W - pad.right, y);
                ctx.stroke();
            }
            ctx.fillText(val.toFixed(1), pad.left - 4, y + 3);
        }

        const gap = chartW / (n - 1);

        function drawLine(values, color) {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const x = pad.left + gap * i;
                const y = zeroY - (values[i] / yMax) * (chartH / 2);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();

            ctx.fillStyle = color;
            for (let i = 0; i < n; i++) {
                const x = pad.left + gap * i;
                const y = zeroY - (values[i] / yMax) * (chartH / 2);
                ctx.beginPath();
                ctx.arc(x, y, i === highlightMonth ? 5 : 3, 0, Math.PI * 2);
                ctx.fill();
                // highlight ring
                if (i === highlightMonth) {
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                }
            }
        }

        drawLine(uVals, this.colors.uMean);
        drawLine(vVals, this.colors.vMean);

        // month labels
        ctx.fillStyle = this.colors.text;
        ctx.font = `9px ${this.font}`;
        ctx.textAlign = 'center';
        for (let i = 0; i < n; i++) {
            ctx.font = (i === highlightMonth) ? `bold 9px ${this.font}` : `9px ${this.font}`;
            ctx.fillText(months[i], pad.left + gap * i, H - pad.bottom + 14);
        }

        // y label
        ctx.save();
        ctx.translate(12, pad.top + chartH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = this.colors.text;
        ctx.font = `10px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('Componente (m/s)', 0, 0);
        ctx.restore();

        // title
        ctx.fillStyle = this.colors.text;
        ctx.font = `bold 11px ${this.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('Componentes U y V', W / 2, 16);

        // legend
        const ly = H - 6;
        const lx = pad.left;
        ctx.font = `8px ${this.font}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = this.colors.uMean;
        ctx.fillRect(lx, ly - 6, 10, 3);
        ctx.fillStyle = this.colors.text;
        ctx.fillText('U (Este)', lx + 13, ly);
        const lx2 = lx + 70;
        ctx.fillStyle = this.colors.vMean;
        ctx.fillRect(lx2, ly - 6, 10, 3);
        ctx.fillStyle = this.colors.text;
        ctx.fillText('V (Norte)', lx2 + 13, ly);
    }

    /* ─── direction frequency horizontal bar chart ───────────────────── */
    drawDirectionFrequency(canvas, freq, labels) {
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = this.colors.bg;
        ctx.fillRect(0, 0, W, H);

        const pad = { top: 24, right: 12, bottom: 8, left: 32 };
        const chartW = W - pad.left - pad.right;
        const chartH = H - pad.top - pad.bottom;

        const maxFreq = Math.max(...freq, 1);
        const barH = chartH / 16 * 0.75;
        const gap = chartH / 16;

        ctx.fillStyle = '#37474f';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Frecuencia por direccion', W / 2, 14);

        for (let d = 0; d < 16; d++) {
            const y = pad.top + gap * d + (gap - barH) / 2;
            const w = (freq[d] / maxFreq) * chartW;

            ctx.fillStyle = '#2196f3';
            ctx.beginPath();
            ctx.roundRect(pad.left, y, w, barH, [0, 3, 3, 0]);
            ctx.fill();

            ctx.fillStyle = '#37474f';
            ctx.font = '8px "Segoe UI", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(freq[d].toFixed(1) + '%', pad.left + w + 4, y + barH / 2 + 3);

            ctx.fillStyle = '#546e7a';
            ctx.textAlign = 'right';
            ctx.fillText(labels[d], pad.left - 4, y + barH / 2 + 3);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = RegionalCharts;
}
