
/* ==========================================
   GROUP B — DRAWING SYSTEM
========================================== */

const SVG_NS = "http://www.w3.org/2000/svg";

const starfield = document.getElementById("starfield");

const backgroundLayer =
    document.getElementById("background-stars");

const referenceLayer =
    document.getElementById("reference-lines");

const userLayer =
    document.getElementById("user-lines");

const interactiveLayer =
    document.getElementById("interactive-stars");

let activeConstellation = null;
let selectedStar = null;
let userConnections = [];


/* Load constellation */

function loadDrawing(constellation, showReference) {

    activeConstellation = constellation;
    selectedStar = null;
    userConnections = [];

    backgroundLayer.innerHTML = "";
    referenceLayer.innerHTML = "";
    userLayer.innerHTML = "";
    interactiveLayer.innerHTML = "";


    /* Background stars */

    (constellation.backgroundStars || []).forEach(star => {

        const circle = document.createElementNS(
            SVG_NS, "circle"
        );

        circle.setAttribute("cx", star.x);
        circle.setAttribute("cy", star.y);
        circle.setAttribute("r", star.radius || 1.5);
        circle.setAttribute("fill", "#778092");
        circle.setAttribute("opacity", "0.65");

        backgroundLayer.appendChild(circle);

    });


    /* WESTERN constellation reference */

    if (showReference) {

        constellation.westernLines.forEach(connection => {

            drawLine(connection, referenceLayer, true);

        });

    }


    /* Interactive stars */

    constellation.stars.forEach(star => {

        createInteractiveStar(star);

    });

}


/* Create interactive star */

function createInteractiveStar(star) {

    const group = document.createElementNS(
        SVG_NS, "g"
    );

    group.setAttribute("data-star-id", star.id);
    group.setAttribute("class", "star-group");

    group.style.cursor = "pointer";
    group.style.touchAction = "none";


    /* Invisible touch area */

    const hitbox = document.createElementNS(
        SVG_NS, "circle"
    );

    hitbox.setAttribute("cx", star.x);
    hitbox.setAttribute("cy", star.y);
    hitbox.setAttribute("r", "14");
    hitbox.setAttribute("fill", "transparent");
    hitbox.setAttribute("pointer-events", "all");


    /* Visible star */

    const circle = document.createElementNS(
        SVG_NS, "circle"
    );

    circle.setAttribute("cx", star.x);
    circle.setAttribute("cy", star.y);
    circle.setAttribute("r", star.radius || 4);
    circle.setAttribute("fill", "#f2f1ee");
    circle.setAttribute("class", "star-dot");
    circle.setAttribute("pointer-events", "none");

    group.appendChild(hitbox);
    group.appendChild(circle);

    group.addEventListener("pointerdown", event => {

        event.preventDefault();

        selectStar(star.id);

    });

    interactiveLayer.appendChild(group);

}


/* Select two stars */

function selectStar(starID) {

    if (selectedStar === null) {

        selectedStar = starID;

        updateStarSelection();

        return;

    }


    /* Deselect the same star */

    if (String(selectedStar) === String(starID)) {

        selectedStar = null;

        updateStarSelection();

        return;

    }


    const connection = [selectedStar, starID];

    const key = connectionKey(connection);


    /* Prevent duplicate user connections */

    const alreadyExists = userConnections.some(

        existing => connectionKey(existing) === key

    );


    if (!alreadyExists) {

        userConnections.push(connection);

        drawLine(connection, userLayer, false);

    }


    selectedStar = null;

    updateStarSelection();

}


/* Draw a connection */

function drawLine(connection, layer, isReference) {

    const firstStar = activeConstellation.stars.find(

        star => String(star.id) === String(connection[0])

    );

    const secondStar = activeConstellation.stars.find(

        star => String(star.id) === String(connection[1])

    );


    if (!firstStar || !secondStar) {

        return;

    }


    const line = document.createElementNS(
        SVG_NS, "line"
    );

    line.setAttribute("x1", firstStar.x);
    line.setAttribute("y1", firstStar.y);
    line.setAttribute("x2", secondStar.x);
    line.setAttribute("y2", secondStar.y);

    line.setAttribute(
        "stroke",
        isReference ? "#d4ba83" : "#63b4ff"
    );

    line.setAttribute(
        "stroke-width",
        isReference ? "2" : "3.5"
    );

    line.setAttribute(
        "opacity",
        isReference ? "0.75" : "1"
    );

    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("pointer-events", "none");

    line.setAttribute(
        "class",
        isReference ? "reference-line" : "user-line"
    );

    layer.appendChild(line);

}


/* Highlight selected star */

function updateStarSelection() {

    interactiveLayer.querySelectorAll(".star-group")
        .forEach(group => {

            const circle =
                group.querySelector(".star-dot");

            const starID =
                group.getAttribute("data-star-id");

            const isSelected =

                selectedStar !== null &&

                String(selectedStar) === starID;

            const star = activeConstellation.stars.find(

                item => String(item.id) === starID

            );

            circle.setAttribute(
                "fill",
                isSelected ? "#63b4ff" : "#f2f1ee"
            );

            circle.setAttribute(
                "r",
                isSelected ? 7 : (star.radius || 4)
            );

        });

}


/* Redraw participant connections */

function redrawUserLines() {

    userLayer.innerHTML = "";

    userConnections.forEach(connection => {

        drawLine(connection, userLayer, false);

    });

}


/* Undo last connection */

function undoConnection() {

    userConnections.pop();

    selectedStar = null;

    redrawUserLines();

    updateStarSelection();

}


/* Clear participant drawing */

function clearConnections() {

    userConnections = [];

    selectedStar = null;

    redrawUserLines();

    updateStarSelection();

}


/* Return participant drawing */

function getUserConnections() {

    return userConnections.map(connection => [

        ...connection

    ]);

}
