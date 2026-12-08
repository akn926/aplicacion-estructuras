
/* =====================================================
   STRUCTURAL BEAM ANALYZER
   MÓDULO: GESTIÓN DE CARGAS

   Funciones:
   - Mostrar campos según el tipo de carga.
   - Validar los parámetros introducidos.
   - Añadir cargas a la estructura.
   - Mostrar la lista de cargas.
   - Eliminar cargas.
   - Comunicar cambios al módulo gráfico.
===================================================== */


/* =====================================================
   1. ELEMENTOS HTML
===================================================== */

const loadTypeInput = document.getElementById("loadType");
const addLoadButton = document.getElementById("addLoadButton");
const loadsContainer = document.getElementById("loadsContainer");

const beamLengthField = document.getElementById("beamLength");


/* =====================================================
   2. ALMACENAMIENTO DE CARGAS
===================================================== */

// Lista que contendrá todas las cargas introducidas.

let beamLoads = [];

let nextLoadId = 1;


/* =====================================================
   3. MOSTRAR CAMPOS SEGÚN EL TIPO DE CARGA
===================================================== */

function updateLoadFields() {

    const selectedType = loadTypeInput.value;

    const loadFieldGroups = document.querySelectorAll(
        ".load-fields"
    );

    loadFieldGroups.forEach(group => {

        const groupType = group.dataset.loadType;

        group.hidden = groupType !== selectedType;

    });

}


// Detectar cambios en el selector.

loadTypeInput.addEventListener("change", updateLoadFields);


/* =====================================================
   4. OBTENER VALORES DE LOS CAMPOS
===================================================== */

function getFieldValue(id) {

    const field = document.getElementById(id);

    if (!field || field.value.trim() === "") {
        return NaN;
    }

    return Number(field.value);

}


/* =====================================================
   5. VALIDAR VALORES NUMÉRICOS
===================================================== */

function isValidPositiveNumber(value) {

    return Number.isFinite(value) && value > 0;

}


function isValidPosition(value, length) {

    return (
        Number.isFinite(value) &&
        value >= 0 &&
        value <= length
    );

}


/* =====================================================
   6. LEER Y VALIDAR UNA CARGA PUNTUAL
===================================================== */

function readPointLoad(length) {

    const magnitude = getFieldValue("pointMagnitude");
    const position = getFieldValue("pointPosition");

    const direction = document.getElementById(
        "pointDirection"
    ).value;


    if (!isValidPositiveNumber(magnitude)) {

        return {
            error: "La magnitud de la carga debe ser mayor que cero."
        };

    }


    if (!isValidPosition(position, length)) {

        return {
            error: "La posición de la carga debe estar dentro de la viga."
        };

    }


    return {
        type: "point",
        magnitude: magnitude,
        position: position,
        direction: direction,
        unit: "kN"
    };

}


/* =====================================================
   7. LEER Y VALIDAR UNA CARGA UNIFORME
===================================================== */

function readUniformLoad(length) {

    const magnitude = getFieldValue("uniformMagnitude");

    const start = getFieldValue("uniformStart");
    const end = getFieldValue("uniformEnd");

    const direction = document.getElementById(
        "uniformDirection"
    ).value;


    if (!isValidPositiveNumber(magnitude)) {

        return {
            error: "La intensidad debe ser mayor que cero."
        };

    }


    if (
        !isValidPosition(start, length) ||
        !isValidPosition(end, length) ||
        start >= end
    ) {

        return {
            error: "El tramo de aplicación no es válido. Comprueba las posiciones inicial y final."
        };

    }


    return {
        type: "uniform",
        magnitude: magnitude,
        start: start,
        end: end,
        direction: direction,
        unit: "kN/m"
    };

}


/* =====================================================
   8. LEER Y VALIDAR UNA CARGA TRIANGULAR
===================================================== */

function readTriangularLoad(length) {

    const magnitude = getFieldValue("triangularMagnitude");

    const start = getFieldValue("triangularStart");
    const end = getFieldValue("triangularEnd");

    const orientation = document.getElementById(
        "triangularOrientation"
    ).value;

    const direction = document.getElementById(
        "triangularDirection"
    ).value;


    if (!isValidPositiveNumber(magnitude)) {

        return {
            error: "La intensidad máxima debe ser mayor que cero."
        };

    }


    if (
        !isValidPosition(start, length) ||
        !isValidPosition(end, length) ||
        start >= end
    ) {

        return {
            error: "El tramo de aplicación de la carga triangular no es válido."
        };

    }


    return {
        type: "triangular",
        magnitude: magnitude,
        start: start,
        end: end,
        orientation: orientation,
        direction: direction,
        unit: "kN/m"
    };

}


/* =====================================================
   9. LEER Y VALIDAR UNA CARGA TRAPEZOIDAL
===================================================== */

function readTrapezoidalLoad(length) {

    const startMagnitude = getFieldValue(
        "trapezoidalStartMagnitude"
    );

    const endMagnitude = getFieldValue(
        "trapezoidalEndMagnitude"
    );

    const start = getFieldValue("trapezoidalStart");
    const end = getFieldValue("trapezoidalEnd");

    const direction = document.getElementById(
        "trapezoidalDirection"
    ).value;


    if (
        !Number.isFinite(startMagnitude) ||
        !Number.isFinite(endMagnitude) ||
        startMagnitude < 0 ||
        endMagnitude < 0 ||
        (startMagnitude === 0 && endMagnitude === 0)
    ) {

        return {
            error: "Las intensidades deben ser no negativas y al menos una debe ser mayor que cero."
        };

    }


    if (
        !isValidPosition(start, length) ||
        !isValidPosition(end, length) ||
        start >= end
    ) {

        return {
            error: "El tramo de aplicación de la carga trapezoidal no es válido."
        };

    }


    return {
        type: "trapezoidal",
        startMagnitude: startMagnitude,
        endMagnitude: endMagnitude,
        start: start,
        end: end,
        direction: direction,
        unit: "kN/m"
    };

}


/* =====================================================
   10. LEER Y VALIDAR UN MOMENTO CONCENTRADO
===================================================== */

function readMomentLoad(length) {

    const magnitude = getFieldValue("momentMagnitude");
    const position = getFieldValue("momentPosition");
    const direction = document.getElementById("momentDirection").value;

    if (!isValidPositiveNumber(magnitude)) {
        return { error: "La magnitud del momento debe ser mayor que cero." };
    }

    if (!isValidPosition(position, length)) {
        return { error: "La posición del momento debe estar dentro de la viga." };
    }

    if (!["clockwise", "counterclockwise"].includes(direction)) {
        return { error: "El sentido del momento concentrado no es válido." };
    }

    return {
        type: "moment",
        magnitude,
        position,
        direction,
        unit: "kN·m"
    };
}


/* =====================================================
   11. LEER LA CARGA SELECCIONADA
===================================================== */

function readSelectedLoad() {

    const length = Number(beamLengthField.value);

    if (!Number.isFinite(length) || length <= 0) {

        return {
            error: "Primero debes introducir una longitud de viga válida."
        };

    }


    const selectedType = loadTypeInput.value;

    let loadData;


    switch (selectedType) {

        case "point":

            loadData = readPointLoad(length);

            break;


        case "uniform":

            loadData = readUniformLoad(length);

            break;


        case "triangular":

            loadData = readTriangularLoad(length);

            break;


        case "trapezoidal":

            loadData = readTrapezoidalLoad(length);

            break;

        case "moment":

            loadData = readMomentLoad(length);

            break;

        default:

            return {
                error: "El tipo de carga seleccionado no es válido."
            };

    }


    return loadData;

}


/* =====================================================
   11. DESCRIPCIÓN DE LAS CARGAS
===================================================== */

function getLoadDescription(load) {

    switch (load.type) {

        case "point":

            return `Carga puntual: ${load.magnitude} kN en x = ${load.position} m`;


        case "uniform":

            return `Carga uniforme: ${load.magnitude} kN/m entre ${load.start} y ${load.end} m`;


        case "triangular":

            const orientationText = load.orientation === "max-at-start"
                ? "máxima al inicio"
                : "máxima al final";

            return `Carga triangular: ${load.magnitude} kN/m (${orientationText}) entre ${load.start} y ${load.end} m`;


        case "trapezoidal":

            return `Carga trapezoidal: ${load.startMagnitude} → ${load.endMagnitude} kN/m entre ${load.start} y ${load.end} m`;

        case "moment":

            return `Momento concentrado: ${load.magnitude} kN·m ${load.direction === "clockwise" ? "horario" : "antihorario"} en x = ${load.position} m`;

        default:

            return "Carga no identificada.";

    }

}


/* =====================================================
   12. REPRESENTAR LA LISTA DE CARGAS
===================================================== */

function renderLoadsList() {

    if (beamLoads.length === 0) {

        loadsContainer.className = "empty-state";

        loadsContainer.textContent =
            "No hay cargas adicionales.";

        return;

    }


    loadsContainer.className = "loads-items";

    loadsContainer.innerHTML = "";


    beamLoads.forEach(load => {

        const loadItem = document.createElement("div");

        loadItem.className = "load-item";


        const description = document.createElement("div");

        description.className = "load-description";

        description.textContent =
            `${load.id}. ${getLoadDescription(load)}`;


        const direction = document.createElement("span");

        direction.className = "load-direction";

        direction.textContent =
            load.direction === "down"
                ? "↓ Hacia abajo"
                : "↑ Hacia arriba";


        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-load-button";

        deleteButton.type = "button";

        deleteButton.textContent = "Eliminar";

        deleteButton.dataset.loadId = load.id;


        loadItem.appendChild(description);

        loadItem.appendChild(direction);

        loadItem.appendChild(deleteButton);


        loadsContainer.appendChild(loadItem);

    });

}


/* =====================================================
   13. COMUNICAR CAMBIOS AL MÓDULO GRÁFICO
===================================================== */

function notifyLoadsChanged() {

    document.dispatchEvent(
        new CustomEvent("loadsChanged", {
            detail: {
                loads: getBeamLoads()
            }
        })
    );

}


/* =====================================================
   14. OBTENER LAS CARGAS
===================================================== */

// Esta función permitirá que beam-diagram.js
// consulte las cargas almacenadas.

function getBeamLoads() {

    return beamLoads.map(load => ({ ...load }));

}


// Exponer la función para otros módulos.

window.getBeamLoads = getBeamLoads;


/* =====================================================
   15. AÑADIR UNA CARGA
===================================================== */

function addLoad() {

    const loadData = readSelectedLoad();


    // Comprobar errores

    if (loadData.error) {

        alert(loadData.error);

        return;

    }


    // Asignar identificador único

    loadData.id = nextLoadId++;

    // Guardar carga

    beamLoads.push(loadData);


    // Actualizar interfaz

    renderLoadsList();

    notifyLoadsChanged();


    console.log("Carga añadida:", loadData);

}


addLoadButton.addEventListener("click", addLoad);


/* =====================================================
   16. ELIMINAR UNA CARGA
===================================================== */

loadsContainer.addEventListener("click", function(event) {

    const button = event.target.closest(
        ".delete-load-button"
    );

    if (!button) {
        return;
    }


    const loadId = Number(button.dataset.loadId);


    beamLoads = beamLoads.filter(
        load => load.id !== loadId
    );


    renderLoadsList();

    notifyLoadsChanged();


    console.log("Carga eliminada:", loadId);

});


/* =====================================================
   17. ACTUALIZAR LA LISTA AL INICIAR
===================================================== */

updateLoadFields();

renderLoadsList();


console.log("Módulo de gestión de cargas cargado correctamente.");
