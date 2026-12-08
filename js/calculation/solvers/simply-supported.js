
/* =====================================================
   SOLVER: VIGA BIAPOYADA

   Dos reacciones verticales:
   - Apoyo A en x = 0.
   - Apoyo B en x = L.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.solveSimplySupported = function (
    length,
    loads
) {

    let totalExternalForce = 0;
    let totalMomentAtA = 0;

    for (const load of loads) {

        if (load.type === "moment") {

            // El par concentrado se suma directamente al momento externo.
            totalMomentAtA += load.moment;

        } else if (load.type === "point") {

            totalExternalForce += load.force;

            totalMomentAtA +=
                load.force * load.position;

        } else {

            // Cargas distribuidas:
            // se utiliza su resultante y centroide.

            totalExternalForce += load.resultant;

            totalMomentAtA +=
                load.resultant * load.centroid;
        }
    }

    // Equilibrio vertical:
    // RA + RB + sum(Fext) = 0

    // Equilibrio de momentos en A:
    // RB * L + sum(Mext,A) = 0

    const reactionB = -totalMomentAtA / length;

    const reactionA =
        -totalExternalForce - reactionB;

    return {

        reactionA,
        reactionB,

        // En una viga biapoyada no existe reacción de momento.
        reactionMoment: 0,
        supportB: length,

        totalExternalForce,
        totalMomentAtA,

        equations: {

            vertical:
                `RA + RB + (${totalExternalForce.toFixed(4)}) = 0`,

            momentA:
                `RB · ${length} + (${totalMomentAtA.toFixed(4)}) = 0`
        }
    };
};
