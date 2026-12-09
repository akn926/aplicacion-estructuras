
/* =====================================================
   SOLVER: VIGA BIAPOYADA CON UN VOLADIZO A LA DERECHA

   - Apoyo A en x = 0.
   - Apoyo B en una posición interior.
   - Extremo libre en x = L.
   - Reacciones verticales en A y B.

   Convención:
   - Fuerzas hacia arriba positivas.
   - Momentos antihorarios positivos.

   Cargas admitidas en esta etapa:
   - Puntuales.
   - Uniformes.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.solveOverhangOne = function (
    length,
    loads
) {

    const supportA = Number(
        document.getElementById("supportA").value
    );

    const supportB = Number(
        document.getElementById("supportB").value
    );

    const EPS = 1e-9;

    // -------------------------------------------------
    // 1. VALIDAR GEOMETRÍA
    // -------------------------------------------------

    if (
        Math.abs(supportA) > EPS ||
        supportB <= supportA ||
        supportB >= length
    ) {
        throw new Error(
            "Para esta versión, el apoyo A debe estar en x = 0 y el apoyo B debe estar entre 0 y L."
        );
    }

    const supportSpan = supportB - supportA;

    // -------------------------------------------------
    // 2. SUMATORIA DE FUERZAS Y MOMENTOS EXTERNOS
    // -------------------------------------------------

    let totalExternalForce = 0;
    let totalMomentAtA = 0;

    for (const load of loads) {

        if (load.type === "moment") {

            totalMomentAtA += load.moment;

        } else if (load.type === "point") {

            totalExternalForce += load.force;

            totalMomentAtA +=
                load.force * (load.position - supportA);

        } else if (load.type === "uniform") {

            totalExternalForce += load.resultant;

            totalMomentAtA +=
                load.resultant * (load.centroid - supportA);

        } else {

            throw new Error(
                `Tipo de carga no implementado en este solver: ${load.type}`
            );
        }
    }

    // -------------------------------------------------
    // 3. CALCULAR REACCIONES
    // -------------------------------------------------

    // Equilibrio de momentos respecto de A:
    //
    // RB * (xB - xA) + ΣMext,A = 0

    const reactionB =
        -totalMomentAtA / supportSpan;

    // Equilibrio vertical:
    //
    // RA + RB + ΣFext = 0

    const reactionA =
        -totalExternalForce - reactionB;

    // -------------------------------------------------
    // 4. DEVOLVER RESULTADOS
    // -------------------------------------------------

    return {

        reactionA,
        reactionB,

        reactionMoment: 0,

        supportA,
        supportB,
        supportSpan,

        totalExternalForce,
        totalMomentAtA,

        equations: {

            vertical:
                `RA + RB + (${totalExternalForce.toFixed(4)}) = 0`,

            momentA:
                `RB · ${supportSpan.toFixed(4)} + (${totalMomentAtA.toFixed(4)}) = 0`
        }
    };
};
