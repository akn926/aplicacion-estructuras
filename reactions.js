/* =====================================================
   SELECTOR DEL MOTOR DE REACCIONES
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.calculateReactions = function (
    length,
    loads
) {

    const beamType = document.getElementById("beamType").value;

    if (beamType === "simply-supported") {

        return window.BeamCalculation.solveSimplySupported(
            length,
            loads
        );
    }

    if (beamType === "cantilever") {

        return window.BeamCalculation.solveCantilever(
            length,
            loads
        );
    }

    if (beamType === "overhang-one") {

        return window.BeamCalculation.solveOverhangOne(
            length,
            loads
        );
    }

    throw new Error(
        "El solver todavía no está implementado para este tipo de viga."
    );
};
