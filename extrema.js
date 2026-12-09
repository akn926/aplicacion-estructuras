
/* =====================================================
   BÚSQUEDA DE EXTREMOS Y PUNTOS DE CORTANTE NULO

   Identifica:
   - Máximo global de M(x).
   - Mínimo global de M(x).
   - Puntos donde V(x) = 0.
   - Intervalos donde V(x) = 0.
   - Cambios de signo de V por saltos discontinuos.

   Compatible con:
   - Cargas puntuales.
   - Cargas uniformes.
   - Cargas triangulares.
   - Cargas trapezoidales.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

(function () {

    const TOL = 1e-8;

    function nearlyEqual(a, b) {
        return Math.abs(a - b) <= TOL;
    }

    function uniquePositions(items) {

        const sorted = items.sort((a, b) => a - b);

        return sorted.filter((value, index) =>
            index === 0 ||
            !nearlyEqual(value, sorted[index - 1])
        );
    }

    // -------------------------------------------------
    // RESOLVER V(t) = a*t² + b*t + c = 0
    // -------------------------------------------------

    function solveQuadratic(a, b, c) {

        if (nearlyEqual(a, 0)) {

            if (nearlyEqual(b, 0)) {
                return [];
            }

            return [-c / b];
        }

        let discriminant = b * b - 4 * a * c;

        if (discriminant < -TOL) {
            return [];
        }

        if (Math.abs(discriminant) <= TOL) {
            return [-b / (2 * a)];
        }

        discriminant = Math.max(0, discriminant);

        const sqrtD = Math.sqrt(discriminant);

        return [
            (-b - sqrtD) / (2 * a),
            (-b + sqrtD) / (2 * a)
        ];
    }

    // -------------------------------------------------
    // PUNTOS DONDE V(x) = 0
    // -------------------------------------------------

    function findShearZeros(forceResults) {

        const zeros = [];
        const zeroIntervals = [];
        const signChangesAtJumps = [];

        for (const interval of forceResults.intervals) {

            const x0 = interval.start;
            const x1 = interval.end;

            const V0 = interval.shearAtStart;

            const a = interval.shearQuadratic || 0;
            const b = interval.shearSlope || 0;
            const c = V0;

            // Si el cortante es cero en todo el intervalo.

            if (
                nearlyEqual(a, 0) &&
                nearlyEqual(b, 0) &&
                nearlyEqual(c, 0)
            ) {

                zeroIntervals.push({
                    start: x0,
                    end: x1
                });

                continue;
            }

            // Resolver en coordenada local:
            // t = x - x0

            const roots = solveQuadratic(a, b, c);

            for (const root of roots) {

                if (
                    root >= -TOL &&
                    root <= (x1 - x0) + TOL
                ) {

                    const boundedRoot = Math.max(
                        0,
                        Math.min(x1 - x0, root)
                    );

                    zeros.push({

                        position: x0 + boundedRoot,

                        type: "continuous",

                        interval: [x0, x1]
                    });
                }
            }
        }

        // -------------------------------------------------
        // COMPROBAR SALTOS EN CARGAS PUNTUALES
        // -------------------------------------------------

        for (const point of forceResults.points) {

            const leftV = point.left.shear;
            const rightV = point.right.shear;

            if (
                leftV * rightV < 0 &&
                !nearlyEqual(leftV, 0) &&
                !nearlyEqual(rightV, 0)
            ) {

                signChangesAtJumps.push({

                    position: point.x,

                    leftValue: leftV,
                    rightValue: rightV,

                    type: "discontinuous"
                });
            }
        }

        // -------------------------------------------------
        // ELIMINAR RAÍCES DUPLICADAS
        // -------------------------------------------------

        const uniqueZeros = [];

        for (const zero of zeros) {

            const alreadyExists = uniqueZeros.some(item =>
                nearlyEqual(item.position, zero.position)
            );

            if (!alreadyExists) {
                uniqueZeros.push(zero);
            }
        }

        return {

            points: uniqueZeros,

            intervals: zeroIntervals,

            signChangesAtJumps
        };
    }

    // -------------------------------------------------
    // EXTREMOS GLOBALES DEL MOMENTO FLECTOR
    // -------------------------------------------------

    function findMomentExtrema(
        length,
        reactions,
        loads,
        forceResults,
        shearZeros
    ) {

        const candidates = [0, length];

        candidates.push(
            ...forceResults.positions
        );

        shearZeros.points.forEach(item => {
            candidates.push(item.position);
        });

        shearZeros.intervals.forEach(item => {
            candidates.push(item.start, item.end);
        });

        const positions = uniquePositions(
            candidates.filter(x =>
                x >= -TOL &&
                x <= length + TOL
            )
        );

        const evaluated = [];

        for (const x of positions) {

            const leftResult = window.BeamCalculation.evaluateAt(
                x, reactions, loads, "left"
            );
            const rightResult = window.BeamCalculation.evaluateAt(
                x, reactions, loads, "right"
            );

            // Si existe un salto por un momento concentrado,
            // evaluar ambos lados. En caso contrario basta un valor.
            if (!nearlyEqual(leftResult.moment, rightResult.moment)) {
                evaluated.push({
                    position: x,
                    side: "left",
                    moment: leftResult.moment
                });
                evaluated.push({
                    position: x,
                    side: "right",
                    moment: rightResult.moment
                });
            } else {
                evaluated.push({
                    position: x,
                    side: null,
                    moment: rightResult.moment
                });
            }
        }

        const maxMoment = Math.max(
            ...evaluated.map(item => item.moment)
        );

        const minMoment = Math.min(
            ...evaluated.map(item => item.moment)
        );

        const maxima = evaluated.filter(item =>
            nearlyEqual(item.moment, maxMoment)
        );

        const minima = evaluated.filter(item =>
            nearlyEqual(item.moment, minMoment)
        );

        return {

            maximum: {
                value: maxMoment,
                positions: maxima.map(item => ({
                    position: item.position,
                    side: item.side
                }))
            },

            minimum: {
                value: minMoment,
                positions: minima.map(item => ({
                    position: item.position,
                    side: item.side
                }))
            },

            candidates: evaluated
        };
    }

    // -------------------------------------------------
    // ANÁLISIS COMPLETO
    // -------------------------------------------------

    function analyzeExtrema(
        length,
        reactions,
        loads,
        forceResults
    ) {

        const shearZeros =
            findShearZeros(forceResults);

        const momentExtrema =
            findMomentExtrema(
                length,
                reactions,
                loads,
                forceResults,
                shearZeros
            );

        return {
            shearZeros,
            momentExtrema
        };
    }

    window.BeamCalculation.findShearZeros =
        findShearZeros;

    window.BeamCalculation.findMomentExtrema =
        findMomentExtrema;

    window.BeamCalculation.analyzeExtrema =
        analyzeExtrema;

})();
