
/* =====================================================
   MODELO MATEMÁTICO DE CARGAS

   Convención:
   - Fuerzas e intensidades hacia arriba: positivas.
   - Fuerzas e intensidades hacia abajo: negativas.

   Tipos de carga:
   - moment: momento concentrado (antihorario positivo).
   - point: carga puntual.
   - uniform: carga distribuida uniforme.
   - linear: carga distribuida linealmente variable
             (triangular o trapezoidal).
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.buildLoadModel = function (loads) {

    return loads.map(load => {

        const sign = load.direction === "down" ? -1 : 1;

        // -------------------------------------------------
        // 1. MOMENTO CONCENTRADO
        // Convención: antihorario positivo; horario negativo.
        // -------------------------------------------------

        if (load.type === "moment") {

            const momentSign = load.direction === "clockwise" ? -1 : 1;
            const appliedMoment = momentSign * load.magnitude;

            return {
                id: load.id,
                type: "moment",
                moment: appliedMoment,
                position: load.position,
                description:
                    `M${load.id} = ${appliedMoment} kN·m en x = ${load.position} m`
            };
        }

        // -------------------------------------------------
        // 2. CARGA PUNTUAL
        // -------------------------------------------------

        if (load.type === "point") {

            const force = sign * load.magnitude;

            return {
                id: load.id,
                type: "point",
                force,
                position: load.position,
                description:
                    `P${load.id} = ${force} kN en x = ${load.position} m`
            };
        }

        // -------------------------------------------------
        // 2. CARGA UNIFORME
        // -------------------------------------------------

        if (load.type === "uniform") {

            const intensity = sign * load.magnitude;
            const loadedLength = load.end - load.start;
            const resultant = intensity * loadedLength;

            return {
                id: load.id,
                type: "uniform",
                intensity,
                start: load.start,
                end: load.end,
                resultant,
                centroid: (load.start + load.end) / 2,
                description:
                    `q${load.id} = ${intensity} kN/m entre ${load.start} y ${load.end} m`
            };
        }

        // -------------------------------------------------
        // 3. CARGA TRIANGULAR
        // -------------------------------------------------

        if (load.type === "triangular") {

            let qStart;
            let qEnd;

            if (load.orientation === "max-at-start") {
                qStart = sign * load.magnitude;
                qEnd = 0;
            } else {
                qStart = 0;
                qEnd = sign * load.magnitude;
            }

            return buildLinearLoad(
                load.id,
                load.start,
                load.end,
                qStart,
                qEnd,
                "triangular"
            );
        }

        // -------------------------------------------------
        // 4. CARGA TRAPEZOIDAL
        // -------------------------------------------------

        if (load.type === "trapezoidal") {

            const qStart = sign * load.startMagnitude;
            const qEnd = sign * load.endMagnitude;

            return buildLinearLoad(
                load.id,
                load.start,
                load.end,
                qStart,
                qEnd,
                "trapezoidal"
            );
        }

        throw new Error(
            `Tipo de carga no implementado: ${load.type}`
        );
    });
};


// =====================================================
// CONSTRUIR UNA CARGA DE INTENSIDAD LINEAL
// =====================================================

function buildLinearLoad(id, start, end, qStart, qEnd, originalType) {

    const loadedLength = end - start;

    if (loadedLength <= 0) {
        throw new Error(
            `La carga ${id} tiene un tramo de aplicación no válido.`
        );
    }

    // Pendiente de la distribución:
    // q(x) = qStart + slope * (x - start)

    const slope = (qEnd - qStart) / loadedLength;

    // Resultante: área del trapecio.
    const resultant =
        (qStart + qEnd) * loadedLength / 2;

    // Centroide medido desde el inicio del tramo.
    let centroid;

    if (Math.abs(qStart + qEnd) > 1e-12) {

        centroid = start +
            loadedLength *
            (qStart + 2 * qEnd) /
            (3 * (qStart + qEnd));

    } else {

        centroid = start + loadedLength / 2;
    }

    return {
        id,
        type: "linear",
        originalType,
        start,
        end,
        qStart,
        qEnd,
        slope,
        resultant,
        centroid,
        description:
            `Carga ${originalType} entre ${start} y ${end} m`
    };
}
