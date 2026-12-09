
/* =====================================================
   SOLVER: VIGA EN VOLADIZO

   - Empotramiento en x = 0.
   - Extremo libre en x = L.
   - Reacción vertical en el empotramiento.
   - Momento de reacción en el empotramiento.

   Convención:
   Fuerzas hacia arriba positivas.
   Momentos antihorarios positivos.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.solveCantilever = function (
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

            totalExternalForce += load.resultant;

            totalMomentAtA +=
                load.resultant * load.centroid;
        }
    }

    // Equilibrio vertical:
    // RA + sum(Fext) = 0

    const reactionA = -totalExternalForce;

    // Equilibrio de momentos en el empotramiento:
    // MA + sum(Mext,A) = 0

    const reactionMoment = -totalMomentAtA;

    return {

        reactionA,

        // No existe segundo apoyo.
        reactionB: 0,

        reactionMoment,

        totalExternalForce,
        totalMomentAtA,

        equations: {

            vertical:
                `RA + (${totalExternalForce.toFixed(4)}) = 0`,

            momentA:
                `MA + (${totalMomentAtA.toFixed(4)}) = 0`
        }
    };
};
