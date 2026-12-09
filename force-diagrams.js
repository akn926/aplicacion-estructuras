/* =====================================================
   REPRESENTACIÓN GRÁFICA DE LOS DIAGRAMAS V(x) Y M(x)

   Este módulo NO calcula las leyes estructurales.
   Utiliza evaluateAt() e intervals de internal-forces.js.

   - Dibuja cada tramo por separado.
   - Representa saltos de cortante y momento.
   - Adapta automáticamente las escalas.
   - Muestra ejes, unidades y valores de referencia.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

(function () {

    const SVG_WIDTH = 960;
    const SVG_HEIGHT = 340;
    const MARGIN = { top: 34, right: 28, bottom: 52, left: 78 };
    const SAMPLE_MIN = 16;
    const SAMPLE_MAX = 120;
    const TOL = 1e-8;

    function fmt(value, digits = 2) {
        const clean = Math.abs(value) < 1e-10 ? 0 : value;
        return clean.toFixed(digits);
    }

    function niceStep(range, targetTicks = 5) {
        if (!Number.isFinite(range) || range <= 0) return 1;

        const rough = range / targetTicks;
        const power = Math.pow(10, Math.floor(Math.log10(rough)));
        const fraction = rough / power;

        let niceFraction;
        if (fraction <= 1) niceFraction = 1;
        else if (fraction <= 2) niceFraction = 2;
        else if (fraction <= 2.5) niceFraction = 2.5;
        else if (fraction <= 5) niceFraction = 5;
        else niceFraction = 10;

        return niceFraction * power;
    }

    function buildTicks(min, max, targetTicks = 5) {
        const step = niceStep(max - min, targetTicks);
        const first = Math.ceil(min / step) * step;
        const ticks = [];

        for (let value = first, guard = 0;
             value <= max + step * 1e-8 && guard < 30;
             value += step, guard++) {
            ticks.push(Math.abs(value) < 1e-10 ? 0 : value);
        }

        if (!ticks.length) ticks.push(0);
        return ticks;
    }

    function sampleIntervals(data, kind) {
        const property = kind === "shear" ? "shear" : "moment";
        const samples = [];

        for (const interval of data.forceResults.intervals) {
            const span = interval.end - interval.start;
            const count = Math.max(
                SAMPLE_MIN,
                Math.min(
                    SAMPLE_MAX,
                    Math.ceil(100 * span / Math.max(data.length, 1e-9))
                )
            );

            const points = [];

            for (let i = 0; i <= count; i++) {
                const x = interval.start + span * i / count;
                const side = i === count ? "left" : "right";

                const result = window.BeamCalculation.evaluateAt(
                    x,
                    data.reactions,
                    data.loads,
                    side
                );

                points.push({ x, value: result[property] });
            }

            samples.push({
                start: interval.start,
                end: interval.end,
                points
            });
        }

        return samples;
    }

    function renderDiagram(data, kind) {
        if (
            !data ||
            !data.forceResults ||
            !Array.isArray(data.forceResults.intervals) ||
            typeof window.BeamCalculation.evaluateAt !== "function"
        ) {
            return `<p class="calculation-note">No hay datos suficientes para representar el diagrama.</p>`;
        }

        const isShear = kind === "shear";
        const title = isShear ? "Diagrama de esfuerzo cortante" : "Diagrama de momento flector";
        const axisLabel = isShear ? "V (kN)" : "M (kN·m)";
        const color = isShear ? "#2878c7" : "#15966b";
        const samples = sampleIntervals(data, kind);
        const allValues = samples.flatMap(segment =>
            segment.points.map(point => point.value)
        );

        if (!allValues.length) {
            return `<p class="calculation-note">No hay intervalos disponibles para dibujar el diagrama.</p>`;
        }

        let minValue = Math.min(0, ...allValues);
        let maxValue = Math.max(0, ...allValues);

        if (Math.abs(maxValue - minValue) < 1e-10) {
            minValue -= 1;
            maxValue += 1;
        } else {
            const padding = (maxValue - minValue) * 0.12;
            minValue -= padding;
            maxValue += padding;
        }

        const plotLeft = MARGIN.left;
        const plotRight = SVG_WIDTH - MARGIN.right;
        const plotTop = MARGIN.top;
        const plotBottom = SVG_HEIGHT - MARGIN.bottom;
        const plotWidth = plotRight - plotLeft;
        const plotHeight = plotBottom - plotTop;
        const length = Math.max(data.length, 1e-9);

        const xScale = x => plotLeft + (x / length) * plotWidth;
        const yScale = value =>
            plotBottom - ((value - minValue) / (maxValue - minValue)) * plotHeight;

        const zeroY = yScale(0);
        const yTicks = buildTicks(minValue, maxValue, 5);
        const xTicks = Array.from({ length: 5 }, (_, i) => data.length * i / 4);

        let grid = "";

        for (const tick of yTicks) {
            const y = yScale(tick);
            grid += `
                <line x1="${plotLeft}" y1="${y}" x2="${plotRight}" y2="${y}"
                      class="force-grid-line"/>
                <text x="${plotLeft - 12}" y="${y + 4}" text-anchor="end"
                      class="force-axis-text">${fmt(tick, 2)}</text>
            `;
        }

        for (const tick of xTicks) {
            const x = xScale(tick);
            grid += `
                <line x1="${x}" y1="${plotTop}" x2="${x}" y2="${plotBottom}"
                      class="force-grid-line force-grid-vertical"/>
                <text x="${x}" y="${plotBottom + 22}" text-anchor="middle"
                      class="force-axis-text">${fmt(tick, 2)}</text>
            `;
        }

        let curves = "";

        for (const segment of samples) {
            const coords = segment.points.map(point => ({
                x: xScale(point.x),
                y: yScale(point.value)
            }));

            const linePath = coords.map((point, index) =>
                `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
            ).join(" ");

            const areaPath = [
                linePath,
                `L ${coords[coords.length - 1].x.toFixed(2)} ${zeroY.toFixed(2)}`,
                `L ${coords[0].x.toFixed(2)} ${zeroY.toFixed(2)} Z`
            ].join(" ");

            curves += `
                <path d="${areaPath}" fill="${color}" opacity="0.13"/>
                <path d="${linePath}" fill="none" stroke="${color}"
                      stroke-width="2.8" stroke-linecap="round"
                      stroke-linejoin="round"/>
            `;
        }

        // Marcar los saltos en posiciones donde el valor izquierdo
        // y derecho difiere. No se conectan mediante una diagonal.
        let jumps = "";
        const positions = data.forceResults.positions || [];

        for (const xValue of positions) {
            const left = window.BeamCalculation.evaluateAt(
                xValue, data.reactions, data.loads, "left"
            )[isShear ? "shear" : "moment"];

            const right = window.BeamCalculation.evaluateAt(
                xValue, data.reactions, data.loads, "right"
            )[isShear ? "shear" : "moment"];

            if (Math.abs(left - right) > TOL) {
                const x = xScale(xValue);
                const y1 = yScale(left);
                const y2 = yScale(right);

                jumps += `
                    <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"
                          stroke="${color}" stroke-width="1.8"
                          stroke-dasharray="4 3" opacity="0.9"/>
                    <circle cx="${x}" cy="${y1}" r="3.2" fill="${color}"/>
                    <circle cx="${x}" cy="${y2}" r="3.2" fill="${color}"/>
                `;
            }
        }

        return `
            <div class="force-diagram-card">
                <div class="force-diagram-heading">
                    <h3>${title}</h3>
                    <span>${axisLabel}</span>
                </div>

                <div class="force-diagram-scroll">
                    <svg class="force-diagram-svg"
                         viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}"
                         role="img"
                         aria-label="${title}, desde x igual a cero hasta ${fmt(data.length, 2)} metros">
                        ${grid}

                        <line x1="${plotLeft}" y1="${zeroY}"
                              x2="${plotRight}" y2="${zeroY}"
                              class="force-zero-axis"/>
                        <line x1="${plotLeft}" y1="${plotTop}"
                              x2="${plotLeft}" y2="${plotBottom}"
                              class="force-main-axis"/>
                        <line x1="${plotLeft}" y1="${plotBottom}"
                              x2="${plotRight}" y2="${plotBottom}"
                              class="force-main-axis"/>

                        ${curves}
                        ${jumps}

                        <text x="${plotLeft}" y="18" class="force-axis-title">${axisLabel}</text>
                        <text x="${(plotLeft + plotRight) / 2}"
                              y="${SVG_HEIGHT - 8}"
                              text-anchor="middle"
                              class="force-axis-title">Posición x (m)</text>
                        <text x="${plotLeft + 7}" y="${zeroY - 7}"
                              class="force-zero-label">0</text>
                    </svg>
                </div>

                <p class="calculation-note">
                    La línea horizontal representa el valor cero.
                    Los saltos se muestran en las posiciones de cargas puntuales
                    ${isShear ? "y reacciones" : "o momentos concentrados"}.
                    Los tramos se dibujan por separado para no unir artificialmente
                    valores a ambos lados de una discontinuidad.
                </p>
            </div>
        `;
    }

    window.BeamCalculation.renderForceDiagram = renderDiagram;

})();
