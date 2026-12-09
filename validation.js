/* =====================================================
   VALIDACIÓN DEL MODELO ESTRUCTURAL

   Tipos habilitados:
   - Viga biapoyada.
   - Viga en voladizo.
   - Viga biapoyada con un voladizo.

   Cargas habilitadas:
   - Momentos concentrados.
   - Puntuales.
   - Uniformes.
   - Triangulares.
   - Trapezoidales.
===================================================== */

window.BeamCalculation = window.BeamCalculation || {};

window.BeamCalculation.validate = function () {

    const beamType = document.getElementById("beamType").value;

    const lengthField = document.getElementById("beamLength");
    const supportAField = document.getElementById("supportA");
    const supportBField = document.getElementById("supportB");

    const tolerance = 1e-9;

    // -------------------------------------------------
    // 1. VALIDAR TIPO DE VIGA
    // -------------------------------------------------

    const supportedTypes = [
        "simply-supported",
        "cantilever",
        "overhang-one"
    ];

    if (!supportedTypes.includes(beamType)) {
        return "Este tipo de viga todavía no está implementado.";
    }

    // -------------------------------------------------
    // 2. VALIDAR LONGITUD
    // -------------------------------------------------

    if (!lengthField.value.trim()) {
        return "Debes introducir la longitud de la viga.";
    }

    const length = Number(lengthField.value);

    if (!Number.isFinite(length) || length <= 0) {
        return "La longitud de la viga debe ser mayor que cero.";
    }

    // -------------------------------------------------
    // 3. VALIDAR APOYOS
    // -------------------------------------------------

    const a = Number(supportAField.value);
    const b = Number(supportBField.value);

    if (beamType !== "cantilever") {

        if (
            !supportAField.value.trim() ||
            !supportBField.value.trim()
        ) {
            return "Debes introducir las posiciones de ambos apoyos.";
        }

        if (!Number.isFinite(a) || !Number.isFinite(b)) {
            return "Las posiciones de los apoyos deben ser numéricas.";
        }
    }

    // VIGA BIAPOYADA
    if (beamType === "simply-supported") {

        if (
            Math.abs(a) > tolerance ||
            Math.abs(b - length) > tolerance
        ) {
            return "En una viga biapoyada, A debe estar en x = 0 y B en x = L.";
        }
    }

    // VIGA EN VOLADIZO
    if (beamType === "cantilever") {

        if (!supportAField.value.trim()) {
            return "Debes definir la posición del empotramiento.";
        }

        if (!Number.isFinite(a) || Math.abs(a) > tolerance) {
            return "El empotramiento debe estar en x = 0.";
        }
    }

    // VIGA BIAPOYADA CON UN VOLADIZO A LA DERECHA
    if (beamType === "overhang-one") {

        if (Math.abs(a) > tolerance) {
            return "En esta configuración, el apoyo A debe estar en x = 0.";
        }

        if (
            b <= tolerance ||
            b >= length - tolerance
        ) {
            return "El apoyo B debe estar entre x = 0 y x = L. Debe existir un tramo de voladizo a la derecha.";
        }
    }

    // -------------------------------------------------
    // 4. OBTENER CARGAS
    // -------------------------------------------------

    const loads =
        typeof window.getBeamLoads === "function"
            ? window.getBeamLoads()
            : [];

    // -------------------------------------------------
    // 5. VALIDAR CADA CARGA
    // -------------------------------------------------

    for (const load of loads) {

        // MOMENTO CONCENTRADO
        if (load.type === "moment") {

            if (
                !Number.isFinite(load.position) ||
                load.position < 0 ||
                load.position > length
            ) {
                return `La posición del momento concentrado ${load.id} está fuera de la viga.`;
            }

            if (!Number.isFinite(load.magnitude) || load.magnitude <= 0) {
                return `La magnitud del momento concentrado ${load.id} no es válida.`;
            }

            if (!["clockwise", "counterclockwise"].includes(load.direction)) {
                return `El sentido del momento concentrado ${load.id} no es válido.`;
            }

            continue;
        }

        if (!["up", "down"].includes(load.direction)) {
            return `El sentido de la carga ${load.id} no es válido.`;
        }

        // CARGA PUNTUAL
        if (load.type === "point") {

            if (
                !Number.isFinite(load.position) ||
                load.position < 0 ||
                load.position > length
            ) {
                return `La posición de la carga puntual ${load.id} está fuera de la viga.`;
            }

            if (
                !Number.isFinite(load.magnitude) ||
                load.magnitude <= 0
            ) {
                return `La magnitud de la carga puntual ${load.id} no es válida.`;
            }

            continue;
        }

        // CARGA UNIFORME
        if (load.type === "uniform") {

            if (
                !Number.isFinite(load.start) ||
                !Number.isFinite(load.end) ||
                load.start < 0 ||
                load.end > length ||
                load.start >= load.end
            ) {
                return `El tramo de la carga uniforme ${load.id} no es válido.`;
            }

            if (
                !Number.isFinite(load.magnitude) ||
                load.magnitude <= 0
            ) {
                return `La intensidad de la carga uniforme ${load.id} no es válida.`;
            }

            continue;
        }

        // CARGA TRIANGULAR
        if (load.type === "triangular") {

            if (
                !Number.isFinite(load.start) ||
                !Number.isFinite(load.end) ||
                load.start < 0 ||
                load.end > length ||
                load.start >= load.end
            ) {
                return `El tramo de la carga triangular ${load.id} no es válido.`;
            }

            if (
                !Number.isFinite(load.magnitude) ||
                load.magnitude <= 0
            ) {
                return `La intensidad máxima de la carga triangular ${load.id} no es válida.`;
            }

            if (
                !["max-at-start", "max-at-end"].includes(load.orientation)
            ) {
                return `La orientación de la carga triangular ${load.id} no es válida.`;
            }

            continue;
        }

        // CARGA TRAPEZOIDAL
        if (load.type === "trapezoidal") {

            if (
                !Number.isFinite(load.start) ||
                !Number.isFinite(load.end) ||
                load.start < 0 ||
                load.end > length ||
                load.start >= load.end
            ) {
                return `El tramo de la carga trapezoidal ${load.id} no es válido.`;
            }

            if (
                !Number.isFinite(load.startMagnitude) ||
                !Number.isFinite(load.endMagnitude) ||
                load.startMagnitude < 0 ||
                load.endMagnitude < 0 ||
                (
                    load.startMagnitude === 0 &&
                    load.endMagnitude === 0
                )
            ) {
                return `Las intensidades de la carga trapezoidal ${load.id} no son válidas.`;
            }

            continue;
        }

        return `El tipo de carga ${load.type} todavía no está implementado.`;
    }

    return null;
};