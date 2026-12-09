
/* =====================================================
   PRESENTACIÓN DE RESULTADOS Y PESTAÑAS

   - Reacciones verticales y momento de empotramiento.
   - Comprobación del equilibrio.
   - Valores de cortante y momento.
   - Puntos donde V(x) = 0.
   - Extremos del momento flector.
   - Ecuaciones analíticas por tramos.

   Compatible con:
   - Viga biapoyada.
   - Viga en voladizo.
   - Cargas puntuales.
   - Cargas uniformes.
   - Cargas triangulares y trapezoidales.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

(function () {

    const resultsContent =
        document.getElementById("resultsContent");

    const tabs =
        document.querySelectorAll(".tab-button");

    let latestResults = null;
    let activeTab = "reactions";

    // -------------------------------------------------
    // 1. FUNCIONES AUXILIARES
    // -------------------------------------------------

    function number(value, digits = 3) {

        const clean =
            Math.abs(value) < 1e-10 ? 0 : value;

        return clean.toFixed(digits);
    }

    function signed(value, digits = 3) {

        const clean =
            Math.abs(value) < 1e-10 ? 0 : value;

        if (clean < 0) {
            return ` − ${number(Math.abs(clean), digits)}`;
        }

        return ` + ${number(clean, digits)}`;
    }

    function renderTable(rows) {

        return `
            <div class="calculation-table">
                ${rows.map(([label, value]) => `
                    <div class="calculation-row">
                        <span>${label}</span>
                        <strong>${value}</strong>
                    </div>
                `).join("")}
            </div>
        `;
    }

    // -------------------------------------------------
    // 2. REACCIONES
    // -------------------------------------------------

    function renderReactions(data) {

        const { reactions } = data;

        const rows = [
            [
                "Reacción vertical en A",
                `${number(reactions.reactionA)} kN`
            ]
        ];

        if (data.beamType === "cantilever") {

            rows.push([
                "Momento de reacción en A",
                `${number(reactions.reactionMoment)} kN·m`
            ]);

        } else {

            rows.push([
                "Reacción vertical en B",
                `${number(reactions.reactionB)} kN`
            ]);
        }

        return `
            <h3>Reacciones en los apoyos</h3>

            ${renderTable(rows)}

            <p class="calculation-note">
                El signo positivo de la reacción vertical indica
                sentido hacia arriba. El momento positivo es
                antihorario; el negativo, horario.
            </p>
        `;
    }

    // -------------------------------------------------
    // 3. COMPROBACIÓN DEL EQUILIBRIO
    // -------------------------------------------------

    function renderEquilibrium(data) {

        const { reactions, length } = data;

        // Reacción vertical en B.
        // Si no existe (caso de voladizo), se considera cero.
        const reactionB =
            Number.isFinite(reactions.reactionB)
                ? reactions.reactionB
                : 0;

        const forceResidual =
            reactions.reactionA +
            reactionB +
            reactions.totalExternalForce;

        // Determinar la posición real del apoyo B.
        const supportBPosition =
            Number.isFinite(reactions.supportB)
                ? reactions.supportB
                : data.beamType === "simply-supported"
                    ? length
                    : 0;

        // Equilibrio de momentos respecto a A.
        const momentResidual =
            (reactions.reactionMoment || 0) +
            reactionB * supportBPosition +
            reactions.totalMomentAtA;
            
        const isBalanced =
            Math.abs(forceResidual) < 1e-7 &&
            Math.abs(momentResidual) < 1e-7;

        const momentLabel =
            data.beamType === "cantilever"
                ? "ΣM_A (incluye momento de empotramiento)"
                : "ΣM_A";

        return `
            <h3>Comprobación del equilibrio</h3>

            ${renderTable([
                [
                    "ΣFy",
                    `${number(forceResidual)} kN`
                ],
                [
                    momentLabel,
                    `${number(momentResidual)} kN·m`
                ],
                [
                    "Estado",
                    isBalanced
                        ? "Equilibrio satisfecho"
                        : "Revisar equilibrio"
                ]
            ])}

            <p class="calculation-note">
                Los residuos deben ser aproximadamente cero.
                En el voladizo se incluye el momento de reacción
                del empotramiento en la ecuación de equilibrio.
            </p>
        `;
    }

    // -------------------------------------------------
    // 4. TABLA DE CORTANTES
    // -------------------------------------------------

    function renderShearTable(data) {

        const rows = [];

        for (const point of data.forceResults.points) {

            const x = point.x;

            const hasJump =
                Math.abs(
                    point.right.shear -
                    point.left.shear
                ) > 1e-8;

            if (hasJump) {

                rows.push([
                    `x = ${number(x)} m (antes), V(x⁻)`,
                    `${number(point.left.shear)} kN`
                ]);

                rows.push([
                    `x = ${number(x)} m (después), V(x⁺)`,
                    `${number(point.right.shear)} kN`
                ]);

            } else if (x >= data.length - 1e-9) {

                rows.push([
                    `x = ${number(x)} m (interior, izquierda)`,
                    `${number(point.left.shear)} kN`
                ]);

            } else {

                rows.push([
                    `x = ${number(x)} m`,
                    `${number(point.right.shear)} kN`
                ]);
            }
        }

        return `
            <h3>Valores del esfuerzo cortante V(x)</h3>

            ${window.BeamCalculation.renderForceDiagram(data, "shear")}

            ${renderTable(rows)}

            <p class="calculation-note">
                En una carga puntual el cortante presenta un salto.
                Por eso se muestran por separado los valores
                inmediatamente anteriores V(x⁻) y posteriores V(x⁺).
            </p>

            ${renderShearZeros(data)}
        `;
    }

    // -------------------------------------------------
    // 5. TABLA DE MOMENTOS
    // -------------------------------------------------

    function renderMomentTable(data) {

        const rows = [];

        for (const point of data.forceResults.points) {

            const hasJump = Math.abs(
                point.right.moment - point.left.moment
            ) > 1e-8;

            if (hasJump) {
                rows.push([
                    `x = ${number(point.x)} m (antes), M(x⁻)`,
                    `${number(point.left.moment)} kN·m`
                ]);
                rows.push([
                    `x = ${number(point.x)} m (después), M(x⁺)`,
                    `${number(point.right.moment)} kN·m`
                ]);
            } else {
                rows.push([
                    `x = ${number(point.x)} m`,
                    `${number(point.right.moment)} kN·m`
                ]);
            }
        }

        return `
            <h3>Valores del momento flector M(x)</h3>

            ${window.BeamCalculation.renderForceDiagram(data, "moment")}

            ${renderTable(rows)}

            <p class="calculation-note">
                El momento flector es continuo bajo cargas puntuales.
                En la posición de un momento concentrado presenta un salto;
                por eso se muestran los valores inmediatamente anteriores
                M(x⁻) y posteriores M(x⁺).
            </p>

            ${renderMomentExtrema(data)}
        `;
    }

    // -------------------------------------------------
    // 6. CONSTRUIR TÉRMINOS DE LAS ECUACIONES
    // -------------------------------------------------

    function appendTerm(expression, coefficient, variable) {

        if (Math.abs(coefficient) < 1e-10) {
            return expression;
        }

        return expression +
            signed(coefficient) +
            ` · ${variable}`;
    }

    // -------------------------------------------------
    // 7. ECUACIONES ANALÍTICAS POR TRAMOS
    // -------------------------------------------------

    function renderEquations(data) {

        const intervals =
            data.forceResults.intervals;

        if (!intervals.length) {

            return `
                <h3>Ecuaciones por tramos</h3>
                <p>No se han podido definir intervalos de cálculo.</p>
            `;
        }

        const rows = intervals.map((interval, index) => {

            const x0 = interval.start;

            const v0 = interval.shearAtStart;
            const m0 = interval.momentAtStart;

            const q0 = interval.shearSlope || 0;
            const shearQuadratic =
                interval.shearQuadratic || 0;

            const momentQuadratic =
                interval.momentQuadratic || 0;

            const momentCubic =
                interval.momentCubic || 0;

            // Coordenada local del intervalo.
            const local =
                Math.abs(x0) < 1e-10
                    ? "x"
                    : `(x − ${number(x0)})`;

            // -----------------------------
            // ECUACIÓN DE CORTANTE
            // V = V0 + q0·ξ + a·ξ²
            // -----------------------------

            let shearEquation =
                `V(x) = ${number(v0)}`;

            shearEquation = appendTerm(
                shearEquation,
                q0,
                local
            );

            shearEquation = appendTerm(
                shearEquation,
                shearQuadratic,
                `${local}²`
            );

            // -----------------------------
            // ECUACIÓN DE MOMENTO
            // M = M0 + V0·ξ + b·ξ² + c·ξ³
            // -----------------------------

            let momentEquation =
                `M(x) = ${number(m0)}`;

            momentEquation = appendTerm(
                momentEquation,
                v0,
                local
            );

            momentEquation = appendTerm(
                momentEquation,
                momentQuadratic,
                `${local}²`
            );

            momentEquation = appendTerm(
                momentEquation,
                momentCubic,
                `${local}³`
            );

            return [
                `Tramo ${index + 1}: ${number(interval.start)} < x < ${number(interval.end)} m`,

                `
                    <div class="equation-lines">
                        <div>
                            ${shearEquation}
                            <span class="equation-unit">[kN]</span>
                        </div>

                        <div>
                            ${momentEquation}
                            <span class="equation-unit">[kN·m]</span>
                        </div>
                    </div>
                `
            ];
        });

        return `
            <h3>Ecuaciones analíticas por tramos</h3>

            ${renderTable(rows)}

            <p class="calculation-note">
                Las expresiones utilizan la coordenada local
                de cada tramo: ξ = x − x₀, donde x₀ es el inicio
                del intervalo. Las cargas uniformes generan
                términos lineales en V(x) y cuadráticos en M(x).
                Las cargas lineales generan términos cuadráticos
                en V(x) y cúbicos en M(x). Los momentos concentrados
                producen un salto en M(x), por lo que las ecuaciones
                de los tramos contiguos parten de valores distintos.
            </p>
        `;
    }

    // -------------------------------------------------
    // 8. PUNTOS DONDE V(x) = 0
    // -------------------------------------------------

    function renderShearZeros(data) {

        const zeros = data.extrema.shearZeros;

        const zeroRows = zeros.points.map(item => [
            `x = ${number(item.position)} m`,
            "V(x) = 0 kN"
        ]);

        const intervalRows = zeros.intervals.map(item => [
            `${number(item.start)} – ${number(item.end)} m`,
            "V(x) = 0 en todo el intervalo"
        ]);

        const jumpRows =
            zeros.signChangesAtJumps.map(item => [
                `x = ${number(item.position)} m`,
                `${number(item.leftValue)} → ${number(item.rightValue)} kN`
            ]);

        let html = `
            <h3>Puntos donde V(x) = 0</h3>
        `;

        if (zeroRows.length || intervalRows.length) {

            html += renderTable([
                ...zeroRows,
                ...intervalRows
            ]);

        } else {

            html += `
                <p class="calculation-note">
                    No se han encontrado puntos ni intervalos
                    donde el cortante sea exactamente cero.
                </p>
            `;
        }

        if (jumpRows.length) {

            html += `
                <h3>Cambios de signo por discontinuidad</h3>

                ${renderTable(jumpRows)}

                <p class="calculation-note">
                    Estos cambios de signo se producen mediante
                    un salto del cortante. No representan una
                    raíz continua V(x) = 0.
                </p>
            `;
        }

        return html;
    }

    // -------------------------------------------------
    // 9. EXTREMOS DEL MOMENTO FLECTOR
    // -------------------------------------------------

    function renderMomentExtrema(data) {

        const extrema = data.extrema.momentExtrema;

        const formatExtremaPosition = item => {
            // Compatibilidad con resultados antiguos almacenados como números.
            if (typeof item === "number") return `${number(item)} m`;
            const sideLabel = item.side === "left"
                ? " (M⁻)"
                : item.side === "right"
                    ? " (M⁺)"
                    : "";
            return `${number(item.position)} m${sideLabel}`;
        };

        const maximumPositions =
            extrema.maximum.positions
                .map(formatExtremaPosition)
                .join(", ");

        const minimumPositions =
            extrema.minimum.positions
                .map(formatExtremaPosition)
                .join(", ");

        return `
            <h3>Extremos del momento flector</h3>

            ${renderTable([

                [
                    "Momento máximo",
                    `${number(extrema.maximum.value)} kN·m`
                ],

                [
                    "Posición del máximo",
                    maximumPositions
                ],

                [
                    "Momento mínimo",
                    `${number(extrema.minimum.value)} kN·m`
                ],

                [
                    "Posición del mínimo",
                    minimumPositions
                ]

            ])}

            <p class="calculation-note">
                Los extremos se determinan evaluando el momento
                en los extremos de la viga, las posiciones críticas
                y los puntos interiores donde V(x) = 0.
            </p>
        `;
    }

    // -------------------------------------------------
    // 10. RENDERIZADO DE PESTAÑAS
    // -------------------------------------------------

    function render() {

        if (!latestResults) return;

        const data = latestResults;

        const views = {

            reactions: () => renderReactions(data),

            equilibrium: () => renderEquilibrium(data),

            shear: () => renderShearTable(data),

            moment: () => renderMomentTable(data),

            equations: () => renderEquations(data)
        };

        resultsContent.innerHTML =
            views[activeTab]();
    }

    tabs.forEach(tab => {

        tab.addEventListener("click", () => {

            tabs.forEach(item =>
                item.classList.remove("active")
            );

            tab.classList.add("active");

            activeTab = tab.dataset.tab;

            render();
        });
    });

    // -------------------------------------------------
    // 11. EXPONER FUNCIONES
    // -------------------------------------------------

    window.BeamCalculation.showResults = function (data) {

        latestResults = data;

        activeTab = "reactions";

        tabs.forEach(tab =>
            tab.classList.toggle(
                "active",
                tab.dataset.tab === activeTab
            )
        );

        render();
    };

    window.BeamCalculation.clearResults = function () {

        latestResults = null;

        resultsContent.innerHTML = `
            <div class="result-placeholder">
                <div class="placeholder-icon">Σ</div>

                <h3>Resultados estructurales</h3>

                <p>
                    Configura la viga e introduce sus cargas.
                    Aquí aparecerán las reacciones, comprobaciones
                    de equilibrio y leyes de esfuerzos.
                </p>
            </div>
        `;
    };

})();
