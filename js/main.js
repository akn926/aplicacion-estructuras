/* =====================================================
   CONTROL GENERAL Y ORQUESTACIÓN DEL CÁLCULO
===================================================== */

const calculateButton = document.getElementById("calculateButton");
const calculationStatus = document.getElementById("calculationStatus");

let calculationIsPending = true;

function updateCalculationStatus(message, type) {
    calculationStatus.textContent = message;
    calculationStatus.className = `result-status ${type}`;
}

function markCalculationPending() {
    calculationIsPending = true;
    updateCalculationStatus("Cambios pendientes de cálculo", "pending");
}

document.querySelectorAll(".sidebar input, .sidebar select").forEach(field => {
    field.addEventListener("input", markCalculationPending);
    field.addEventListener("change", markCalculationPending);
});

function calculateBeam() {
    const validationError = window.BeamCalculation.validate();

    if (validationError) {
        window.BeamCalculation.clearResults();
        updateCalculationStatus(validationError, "error");
        calculationIsPending = true;
        return;
    }

    try {
        const length = Number(document.getElementById("beamLength").value);
        const rawLoads = window.getBeamLoads();
        const loads = window.BeamCalculation.buildLoadModel(rawLoads);
        const reactions = window.BeamCalculation.calculateReactions(length, loads);
        const forceResults = window.BeamCalculation.buildForceResults(length, reactions, loads);

        const extrema = window.BeamCalculation.analyzeExtrema(
            length,
            reactions,
            loads,
            forceResults
        );

        const results = {
            length,
            beamType: document.getElementById("beamType").value,
            loads,
            reactions,
            forceResults,
            extrema
        };
        window.BeamCalculation.showResults(results);

        calculationIsPending = false;
        updateCalculationStatus("Cálculo completado", "validated");
        console.log("Resultados del análisis:", results);
    } catch (error) {
        console.error(error);
        calculationIsPending = true;
        updateCalculationStatus(`Error de cálculo: ${error.message}`, "error");
    }
}

calculateButton.addEventListener("click", calculateBeam);

document.addEventListener("loadsChanged", markCalculationPending);

updateCalculationStatus("Pendiente de cálculo", "pending");
console.log("Control de cálculo cargado correctamente.");
