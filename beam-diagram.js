/* =====================================================
   STRUCTURAL BEAM ANALYZER
   MÓDULO: REPRESENTACIÓN GRÁFICA DE VIGAS Y CARGAS
===================================================== */

/* 1. ELEMENTOS HTML */
const beamDiagram = document.getElementById("beamDiagram");
const beamTypeInput = document.getElementById("beamType");
const beamLengthInput = document.getElementById("beamLength");
const supportAInput = document.getElementById("supportA");
const supportBInput = document.getElementById("supportB");

/* 2. CONFIGURACIÓN GRÁFICA */
const SVG_WIDTH = 800;
const SVG_HEIGHT = 280;
const BEAM_START = 80;
const BEAM_END = 720;
const BEAM_Y = 120;
const DIMENSION_Y = 225;

// El SVG se amplía para reservar espacio a las cargas y a las cotas.
beamDiagram.setAttribute("viewBox", `0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`);

/* 3. FUNCIONES AUXILIARES SVG */
function svgLine(x1, y1, x2, y2, className) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${className}" />`;
}

function svgText(x, y, content, className, anchor = "middle") {
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${className}">${content}</text>`;
}

function positionToSVG(position, length) {
    return BEAM_START + (position / length) * (BEAM_END - BEAM_START);
}

function formatNumber(value) {
    return Number(value.toFixed(2)).toString();
}

function getCurrentLoads() {
    return typeof window.getBeamLoads === "function" ? window.getBeamLoads() : [];
}

/* 4. FLECHAS DE CARGA */
function drawArrow(x, yStart, yEnd) {
    const direction = yEnd > yStart ? 1 : -1;
    const headLength = 9;
    const halfWidth = 5;
    const headBaseY = yEnd - direction * headLength;

    let drawing = svgLine(x, yStart, x, headBaseY, "load-arrow");
    drawing += `<polygon points="${x},${yEnd} ${x - halfWidth},${headBaseY} ${x + halfWidth},${headBaseY}" class="load-arrow-head" />`;
    return drawing;
}

function getLoadIntensity(load, ratio) {
    if (load.type === "uniform") return load.magnitude;

    if (load.type === "triangular") {
        return load.orientation === "max-at-start"
            ? load.magnitude * (1 - ratio)
            : load.magnitude * ratio;
    }

    if (load.type === "trapezoidal") {
        return load.startMagnitude + (load.endMagnitude - load.startMagnitude) * ratio;
    }

    return 0;
}

function drawPointLoad(load, lane) {
    const x = positionToSVG(load.position, Number(beamLengthInput.value));
    const downward = load.direction === "down";
    const yStart = downward ? lane : BEAM_Y + 48 + lane * 0.25;
    const yEnd = downward ? BEAM_Y - 8 : BEAM_Y + 8;
    const labelY = downward ? lane - 7 : BEAM_Y + 67 + lane * 0.25;

    let drawing = drawArrow(x, yStart, yEnd);
    drawing += svgText(x, labelY, `${formatNumber(load.magnitude)} kN`, "load-label");
    return drawing;
}

function drawDistributedLoad(load, lane, length) {
    const xStart = positionToSVG(load.start, length);
    const xEnd = positionToSVG(load.end, length);
    const downward = load.direction === "down";
    const count = 7;
    const maxIntensity = load.type === "uniform"
        ? load.magnitude
        : Math.max(load.type === "triangular" ? load.magnitude : load.startMagnitude,
                   load.type === "triangular" ? load.magnitude : load.endMagnitude);

    let drawing = "";
    const points = [];

    for (let i = 0; i < count; i++) {
        const ratio = i / (count - 1);
        const x = xStart + ratio * (xEnd - xStart);
        const intensity = getLoadIntensity(load, ratio);
        const relative = maxIntensity > 0 ? intensity / maxIntensity : 0;
        const arrowLength = 20 + 34 * relative;

        if (downward) {
            const yStart = lane + (54 - arrowLength);
            drawing += drawArrow(x, yStart, BEAM_Y - 8);
            points.push(`${x},${yStart}`);
        } else {
            const yStart = BEAM_Y + 8;
            const yEnd = yStart + arrowLength;
            drawing += drawArrow(x, yStart, yEnd);
            points.push(`${x},${yEnd}`);
        }
    }

    // Línea superior/inferior que delimita visualmente la distribución.
    if (points.length > 1) {
        drawing += `<polyline points="${points.join(" ")}" class="load-distribution" />`;
    }

    const label = load.type === "uniform"
        ? `${formatNumber(load.magnitude)} kN/m`
        : load.type === "triangular"
            ? `${formatNumber(load.magnitude)} kN/m`
            : `${formatNumber(load.startMagnitude)}–${formatNumber(load.endMagnitude)} kN/m`;

    const labelY = downward ? lane - 5 : BEAM_Y + 90 + lane * 0.15;
    drawing += svgText((xStart + xEnd) / 2, labelY, label, "load-label");
    return drawing;
}

function drawMomentLoad(load, length, lane) {
    const x = positionToSVG(load.position, length);
    const y = BEAM_Y - 28 - lane * 0.25;
    const clockwise = load.direction === "clockwise";

    // Arco circular y punta de flecha: horario o antihorario.
    const startX = clockwise ? x - 13 : x + 13;
    const endX = clockwise ? x + 13 : x - 13;
    const sweep = clockwise ? 1 : 0;
    let drawing = `<path d="M ${startX} ${y} A 18 18 0 1 ${sweep} ${endX} ${y}" class="moment-arrow" />`;

    const tipX = endX;
    const tipY = y;
    const direction = clockwise ? 1 : -1;
    drawing += `<polygon points="${tipX},${tipY} ${tipX - 7 * direction},${tipY - 5} ${tipX - 7 * direction},${tipY + 5}" class="load-arrow-head" />`;
    drawing += svgText(x, y - 22, `${formatNumber(load.magnitude)} kN·m`, "load-label");
    return drawing;
}

function drawLoads(loads, length) {
    let drawing = "";

    loads.forEach((load, index) => {
        const lane = 24 + (index % 4) * 13;

        if (load.type === "moment") {
            drawing += drawMomentLoad(load, length, lane);
        } else if (load.type === "point") {
            drawing += drawPointLoad(load, lane);
        } else if (["uniform", "triangular", "trapezoidal"].includes(load.type)) {
            drawing += drawDistributedLoad(load, lane, length);
        }
    });

    return drawing;
}

/* 5. DIBUJO PRINCIPAL DE LA VIGA */
function drawBeam() {

    const length = Number(beamLengthInput.value);

    if (!Number.isFinite(length) || length <= 0) {

        beamDiagram.innerHTML = svgText(
            SVG_WIDTH / 2,
            140,
            "Introduce una longitud válida",
            "diagram-label"
        );

        return;
    }

    const beamType = beamTypeInput.value;

    const xA = Number(supportAInput.value);
    const xB = Number(supportBInput.value);

    const validSupports =
        Number.isFinite(xA) &&
        Number.isFinite(xB) &&
        xA >= 0 &&
        xA <= length &&
        xB >= 0 &&
        xB <= length &&
        xA < xB;

    if (!validSupports && beamType !== "cantilever") {

        beamDiagram.innerHTML = svgText(
            SVG_WIDTH / 2,
            140,
            "Revisa las posiciones de los apoyos",
            "diagram-label"
        );

        return;
    }

    let drawing = "";

    // -------------------------------------------------
    // 1. REPRESENTAR LA VIGA
    // -------------------------------------------------

    drawing += svgLine(
        BEAM_START,
        BEAM_Y,
        BEAM_END,
        BEAM_Y,
        "beam-line"
    );

    // -------------------------------------------------
    // 2. REPRESENTAR LOS APOYOS
    // -------------------------------------------------

    if (beamType === "cantilever") {

        // Empotramiento en el extremo izquierdo.
        drawing += drawFixedSupport(BEAM_START);

        drawing += svgText(
            BEAM_START,
            BEAM_Y + 58,
            "A · Empotramiento",
            "diagram-label"
        );

        // Identificación del extremo libre.
        drawing += svgText(
            BEAM_END,
            BEAM_Y + 40,
            "Extremo libre",
            "diagram-label"
        );

    } else {

        const supportAX =
            positionToSVG(xA, length);

        const supportBX =
            positionToSVG(xB, length);

        drawing += drawPinSupport(supportAX);

        drawing += drawRollerSupport(supportBX);

        drawing += svgText(
            supportAX,
            BEAM_Y + 57,
            "A",
            "diagram-label"
        );

        drawing += svgText(
            supportBX,
            BEAM_Y + 57,
            "B",
            "diagram-label"
        );
    }

    // -------------------------------------------------
    // 3. REPRESENTAR LAS CARGAS
    // -------------------------------------------------

    drawing += drawLoads(
        getCurrentLoads(),
        length
    );

    // -------------------------------------------------
    // 4. REPRESENTAR LAS COTAS
    // -------------------------------------------------

    drawing += drawDimension(
        BEAM_START,
        BEAM_END,
        DIMENSION_Y,
        `L = ${formatNumber(length)} m`
    );

    drawing += svgText(
        BEAM_START,
        BEAM_Y - 20,
        "0",
        "dimension-text"
    );

    drawing += svgText(
        BEAM_END,
        BEAM_Y - 20,
        `${formatNumber(length)} m`,
        "dimension-text"
    );

    beamDiagram.innerHTML = drawing;
}

/* 6. ELEMENTOS DE APOYO */
function drawPinSupport(x) {
    let drawing = `<polygon points="${x},${BEAM_Y} ${x - 18},${BEAM_Y + 30} ${x + 18},${BEAM_Y + 30}" class="support-shape" />`;
    drawing += svgLine(x - 24, BEAM_Y + 33, x + 24, BEAM_Y + 33, "support-ground");
    return drawing;
}

function drawRollerSupport(x) {
    let drawing = `
        <polygon points="${x},${BEAM_Y} ${x - 18},${BEAM_Y + 25} ${x + 18},${BEAM_Y + 25}" class="support-shape" />
        <circle cx="${x - 8}" cy="${BEAM_Y + 29}" r="4" class="support-roller" />
        <circle cx="${x + 8}" cy="${BEAM_Y + 29}" r="4" class="support-roller" />
    `;
    drawing += svgLine(x - 25, BEAM_Y + 36, x + 25, BEAM_Y + 36, "support-ground");
    return drawing;
}

function drawFixedSupport(x) {
    let drawing = svgLine(x, BEAM_Y - 35, x, BEAM_Y + 40, "fixed-wall");
    for (let i = 0; i < 7; i++) {
        const y = BEAM_Y - 35 + i * 12;
        drawing += svgLine(x - 13, y + 8, x, y, "fixed-hatch");
    }
    return drawing;
}

function drawDimension(x1, x2, y, label) {
    let drawing = svgLine(x1, y - 8, x1, y + 8, "dimension-line");
    drawing += svgLine(x2, y - 8, x2, y + 8, "dimension-line");
    drawing += svgLine(x1, y, x2, y, "dimension-line");
    drawing += svgText((x1 + x2) / 2, y + 20, label, "dimension-text");
    return drawing;
}

/* 7. CONFIGURACIÓN AUTOMÁTICA DE APOYOS */
function configureSupportsForBeamType() {
    const length = Number(beamLengthInput.value);
    if (!Number.isFinite(length) || length <= 0) return;

    const type = beamTypeInput.value;
    if (type === "simply-supported") {
        supportAInput.value = 0;
        supportBInput.value = length;
    } else if (type === "overhang-one") {
        supportAInput.value = 0;
        supportBInput.value = formatNumber(length * 0.8);
    } else if (type === "overhang-two") {
        supportAInput.value = formatNumber(length * 0.2);
        supportBInput.value = formatNumber(length * 0.8);
    } else if (type === "cantilever") {
        supportAInput.value = 0;
        supportBInput.value = length;
    }
}

/* 8. EVENTOS */
beamTypeInput.addEventListener("change", () => {
    configureSupportsForBeamType();
    drawBeam();
});

beamLengthInput.addEventListener("input", drawBeam);
supportAInput.addEventListener("input", drawBeam);
supportBInput.addEventListener("input", drawBeam);

document.addEventListener("loadsChanged", drawBeam);

/* 9. DIBUJO INICIAL */
drawBeam();
console.log("Módulo gráfico de vigas y cargas cargado correctamente.");
