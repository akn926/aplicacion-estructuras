
/* =====================================================
   LEYES DE ESFUERZOS INTERNOS

   Convención:
   - Fuerzas verticales hacia arriba: positivas.
   - V(x) positivo según la convención de la sección izquierda.
   - M(x) positivo: momento sagante.
   - dM/dx = V.

   Se admiten:
   - Momentos concentrados (salto de M, sin salto de V).
   - Cargas puntuales.
   - Cargas uniformes.
   - Cargas lineales (triangulares y trapezoidales).

   En una carga puntual:
   - El cortante presenta un salto.
   - El momento permanece continuo.

   Para vigas con un voladizo:
   - Se incorpora la reacción B en su posición real.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

(function () {

    const EPS = 1e-9;

    function nearlyEqual(a, b) {
        return Math.abs(a - b) <= EPS;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    // -------------------------------------------------
    // EVALUAR V(x) Y M(x) EN UNA POSICIÓN
    // -------------------------------------------------

    function evaluateAt(x, reactions, loads, side = "right") {

        let shear = reactions.reactionA;

        let moment =
            -(reactions.reactionMoment || 0) +
            reactions.reactionA * x;

        // REACCIÓN DEL APOYO B
        // Se incorpora únicamente cuando B queda
        // a la izquierda de la sección evaluada.

        if (Number.isFinite(reactions.supportB)) {

            const reactionBIsToLeft =
                x > reactions.supportB ||
                (
                    side === "right" &&
                    nearlyEqual(x, reactions.supportB)
                );

            if (reactionBIsToLeft) {

                shear += reactions.reactionB;

                moment +=
                    reactions.reactionB *
                    (x - reactions.supportB);
            }
        }

        for (const load of loads) {

            // -----------------------------------------
            // MOMENTO CONCENTRADO
            // Un par positivo antihorario produce un salto
            // negativo en M(x) al pasar de izquierda a derecha.
            // El cortante no cambia.
            // -----------------------------------------

            if (load.type === "moment") {

                const isToLeft =
                    x > load.position ||
                    (side === "right" && nearlyEqual(x, load.position));

                if (isToLeft) {
                    moment -= load.moment;
                }
            }

            // -----------------------------------------
            // CARGA PUNTUAL
            // -----------------------------------------

            if (load.type === "point") {

                const isToLeft =
                    x > load.position ||
                    (
                        side === "right" &&
                        nearlyEqual(x, load.position)
                    );

                if (isToLeft) {

                    shear += load.force;

                    moment +=
                        load.force * (x - load.position);
                }
            }

            // -----------------------------------------
            // CARGA UNIFORME
            // -----------------------------------------

            if (load.type === "uniform") {

                const loadedEnd =
                    clamp(x, load.start, load.end);

                const u = Math.max(
                    0,
                    loadedEnd - load.start
                );

                if (u > 0) {

                    shear += load.intensity * u;

                    moment += load.intensity * (
                        (x - load.start) * u -
                        u * u / 2
                    );
                }
            }

            // -----------------------------------------
            // CARGA LINEAL:
            // TRIANGULAR O TRAPEZOIDAL
            // -----------------------------------------

            if (load.type === "linear") {

                const loadedEnd =
                    clamp(x, load.start, load.end);

                const u = Math.max(
                    0,
                    loadedEnd - load.start
                );

                if (u > 0) {

                    const distanceFromStart =
                        x - load.start;

                    // q(t) = qStart + slope * t

                    const q0 = load.qStart;
                    const k = load.slope;

                    // Contribución al cortante.

                    const shearContribution =
                        q0 * u +
                        (k * u * u) / 2;

                    shear += shearContribution;

                    // Contribución al momento.

                    const momentContribution =
                        q0 * (
                            distanceFromStart * u -
                            (u * u) / 2
                        ) +
                        k * (
                            distanceFromStart * u * u / 2 -
                            (u * u * u) / 3
                        );

                    moment += momentContribution;
                }
            }
        }

        return {
            x,
            shear,
            moment
        };
    }

    // -------------------------------------------------
    // POSICIONES CRÍTICAS
    // -------------------------------------------------

    function buildCriticalPositions(
        length,
        loads,
        reactions = {}
    ) {

        const positions = [0, length];

        // Incorporar la posición del apoyo B.
        // Es necesario para dividir correctamente
        // la viga en los dos tramos de C4.

        if (
            Number.isFinite(reactions.supportB) &&
            reactions.supportB >= 0 &&
            reactions.supportB <= length
        ) {
            positions.push(reactions.supportB);
        }

        for (const load of loads) {

            if (load.type === "point" || load.type === "moment") {

                positions.push(load.position);

            } else {

                positions.push(
                    load.start,
                    load.end
                );
            }
        }

        return [...new Set(positions)]
            .filter(x => x >= 0 && x <= length)
            .sort((a, b) => a - b);
    }

    // -------------------------------------------------
    // CONSTRUIR ECUACIONES POR TRAMOS
    // -------------------------------------------------

    function buildPiecewiseEquations(
        length,
        reactions,
        loads,
        positions
    ) {

        const intervals = [];

        for (let i = 0; i < positions.length - 1; i++) {

            const x0 = positions[i];
            const x1 = positions[i + 1];

            if (x1 - x0 <= EPS) continue;

            const atStart = evaluateAt(
                x0,
                reactions,
                loads,
                "right"
            );

            let qAtStart = 0;
            let totalSlope = 0;

            for (const load of loads) {

                // Intensidad uniforme constante.

                if (
                    load.type === "uniform" &&
                    x0 >= load.start - EPS &&
                    x0 < load.end - EPS
                ) {

                    qAtStart += load.intensity;
                }

                // Intensidad lineal variable.

                if (
                    load.type === "linear" &&
                    x0 >= load.start - EPS &&
                    x0 < load.end - EPS
                ) {

                    qAtStart +=
                        load.qStart +
                        load.slope * (x0 - load.start);

                    totalSlope += load.slope;
                }
            }

            intervals.push({

                start: x0,
                end: x1,

                shearAtStart: atStart.shear,
                momentAtStart: atStart.moment,

                // V(x) = V0 + q0*t + (k/2)*t²

                shearSlope: qAtStart,
                shearQuadratic: totalSlope / 2,

                // M(x) = M0 + V0*t
                //       + (q0/2)*t² + (k/6)*t³

                momentQuadratic: qAtStart / 2,
                momentCubic: totalSlope / 6
            });
        }

        return intervals;
    }

    // -------------------------------------------------
    // CONSTRUIR RESULTADOS COMPLETOS
    // -------------------------------------------------

    function buildForceResults(length, reactions, loads) {

        // Se pasan las reacciones para incluir
        // la posición del apoyo B en los tramos.

        const positions =
            buildCriticalPositions(
                length,
                loads,
                reactions
            );

        const points = positions.map(x => ({

            x,

            left: evaluateAt(
                x,
                reactions,
                loads,
                "left"
            ),

            right: evaluateAt(
                x,
                reactions,
                loads,
                "right"
            )
        }));

        const intervals = buildPiecewiseEquations(
            length,
            reactions,
            loads,
            positions
        );

        return {
            positions,
            points,
            intervals
        };
    }

    // -------------------------------------------------
    // EXPONER FUNCIONES
    // -------------------------------------------------

    window.BeamCalculation.evaluateAt = evaluateAt;

    window.BeamCalculation.buildCriticalPositions =
        buildCriticalPositions;

    window.BeamCalculation.buildPiecewiseEquations =
        buildPiecewiseEquations;

    window.BeamCalculation.buildForceResults =
        buildForceResults;

})();
