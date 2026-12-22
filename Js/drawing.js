"use strict";

/* ==========================================
   GROUP B — CONSTELLATION DRAWING SYSTEM

   Overlapping star selection correction
   Accurate astronomical coordinates
   Mouse / Touch / Apple Pencil support
   Counterbalanced reference compatibility
========================================== */


/* ==========================================
   1. SVG ELEMENTS
========================================== */

const starfield = document.getElementById(
    "starfield"
);

const backgroundLayer = document.getElementById(
    "background-stars"
);

const referenceLayer = document.getElementById(
    "reference-lines"
);

const userLayer = document.getElementById(
    "user-lines"
);

const interactiveLayer = document.getElementById(
    "interactive-stars"
);


/* ==========================================
   2. DRAWING VARIABLES
========================================== */

let activeConstellation = null;

let selectedStar = null;

let userConnections = [];

let starMap = new Map();

let picker = null;


starfield.style.touchAction = "none";


/* ==========================================
   3. SVG ELEMENT CREATION HELPER
========================================== */

function svgItem(layer, tag, attrs) {

    const node = document.createElementNS(

        "http://www.w3.org/2000/svg",

        tag

    );


    for (const [key, value] of Object.entries(attrs)) {

        node.setAttribute(key, value);

    }


    layer.appendChild(node);

    return node;

}


/* ==========================================
   4. DRAW CONNECTION LINES

   Gold = Western constellation reference
   Blue = Participant reconstruction
========================================== */

function drawLine(pair, layer, gold) {

    const a = starMap.get(

        String(pair[0])

    );

    const b = starMap.get(

        String(pair[1])

    );


    /* Prevent invalid connections */

    if (!a || !b || a === b) {

        return;

    }


    svgItem(layer, "line", {

        x1: a.x,

        y1: a.y,

        x2: b.x,

        y2: b.y,


        class: gold

            ? "reference-line"

            : "user-line",


        stroke: gold

            ? "#d4ba83"

            : "#63b4ff",


        "stroke-width": gold

            ? 2

            : 3.5,


        "stroke-linecap": "round",


        opacity: gold

            ? 0.75

            : 1,


        "pointer-events": "none"

    });

}


/* ==========================================
   5. DISPLAY INTERACTIVE STARS

   Preserve original coordinates.
   Preserve original star sizes.
========================================== */

function paintStars() {

    interactiveLayer.innerHTML = "";


    for (const s of starMap.values()) {

        const chosen =

            s.id === selectedStar;


        /* Interactive star group */

        const group = svgItem(

            interactiveLayer,

            "g",

            {

                class: "star-group",

                "data-star-id": s.id

            }

        );


        /* Invisible selection area */

        svgItem(group, "circle", {

            cx: s.x,

            cy: s.y,

            r: 14,

            fill: "transparent",

            "pointer-events": "all"

        });


        /* Visible star */

        svgItem(group, "circle", {

            class: "star-dot",

            cx: s.x,

            cy: s.y,

            r: s.radius || 4,


            fill: chosen

                ? "#63b4ff"

                : "#f2f1ee",


            "pointer-events": "none"

        });

    }


    /* Selected star indicator */

    const s = starMap.get(

        String(selectedStar)

    );


    if (s) {

        svgItem(

            interactiveLayer,

            "circle",

            {

                cx: s.x,

                cy: s.y,

                r: (s.radius || 4) + 4,

                fill: "none",

                stroke: "#63b4ff",

                "stroke-width": 1.5,

                "pointer-events": "none"

            }

        );

    }

}


/* ==========================================
   6. REDRAW PARTICIPANT CONNECTIONS
========================================== */

function repaint() {

    userLayer.innerHTML = "";


    for (const pair of userConnections) {

        drawLine(

            pair,

            userLayer,

            false

        );

    }


    paintStars();

}


/* ==========================================
   7. CLOSE OVERLAPPING STAR PICKER
========================================== */

function closePicker() {

    if (!picker) {

        return;

    }


    const old = picker;

    picker = null;


    old.close();

    old.remove();

}


/* ==========================================
   8. LOAD CONSTELLATION

   showReference is controlled by script.js

   TRUE  = display Western reference
   FALSE = hide Western reference
========================================== */

function loadDrawing(

    field,

    showReference,

    saved = []

) {

    closePicker();


    activeConstellation = field;

    selectedStar = null;


    /* Create fast star lookup */

    // Keep the sky's 4:3 aspect ratio and all background stars in frame.
    starfield.setAttribute("viewBox", "24 18 752 564");

    // Display-only offsets in SVG units, keyed by Hipparcos ID.
    // Separate close pairs beyond the 14-unit picker threshold and
    // keep unrelated lines from passing directly through other dots.
    // Preserve the original coordinates and IDs for scoring and export.
    const offsets = {
        // Orion
        22730: [7, -3], 22797: [-4, 1],
        // Taurus
        20885: [1, -8], 20894: [-2, 8], 20713: [6, -7],
        // Cetus
        10234: [2, -3], 10305: [-2, 3], 11791: [-4, 6],
        // Scorpius
        85696: [2, 0.5], 85927: [-2, -0.5]
    };

    starMap = new Map(field.stars.map(star => {
        const [dx, dy] = offsets[star.id] || [0, 0];
        return [String(star.id), {
            ...star, x: star.x + dx, y: star.y + dy
        }];
    }));


    /* Remove previous background */

    backgroundLayer.innerHTML = "";


    /* Always remove previous reference */

    referenceLayer.innerHTML = "";


    /* ======================================
       Background stars
    ====================================== */

    for (const s of field.backgroundStars || []) {

        svgItem(

            backgroundLayer,

            "circle",

            {

                cx: s.x,

                cy: s.y,

                r: s.radius || 1.5,

                fill: "#778092",

                opacity: 0.65,

                "pointer-events": "none"

            }

        );

    }


    /* ======================================
       Western reference lines

       Only displayed when required by
       the current experimental condition.
    ====================================== */

    if (showReference === true) {

        for (const pair of field.westernLines) {

            drawLine(

                pair,

                referenceLayer,

                true

            );

        }

    }


    /* Restore participant drawing */

    restoreConnections(saved);

}


/* ==========================================
   9. RESTORE SAVED CONNECTIONS

   Used when:
   - Returning to previous questions
   - Refreshing the browser
   - Resuming an unfinished experiment
========================================== */

function restoreConnections(saved = []) {

    selectedStar = null;

    userConnections = [];


    const seen = new Set();


    for (const pair of Array.isArray(saved)

        ? saved

        : []

    ) {

        /* Validate connection format */

        if (

            !Array.isArray(pair) ||

            pair.length !== 2

        ) {

            continue;

        }


        const a = starMap.get(

            String(pair[0])

        );

        const b = starMap.get(

            String(pair[1])

        );


        /* Prevent invalid star connections */

        if (!a || !b || a === b) {

            continue;

        }


        /* Prevent duplicate connections */

        const key = connectionKey(pair);


        if (seen.has(key)) {

            continue;

        }


        seen.add(key);


        userConnections.push([

            a.id,

            b.id

        ]);

    }


    repaint();

}


/* ==========================================
   10. RETRIEVE PARTICIPANT CONNECTIONS

   Return independent copies to prevent
   accidental mutation of saved answers.
========================================== */

function getUserConnections() {

    return userConnections.map(

        pair => [...pair]

    );

}


/* ==========================================
   11. NOTIFY EXPERIMENT CONTROLLER

   Automatically save drawing changes.
========================================== */

function notifyDrawingChanged() {

    starfield.dispatchEvent(

        new CustomEvent(

            "drawingchange",

            {

                bubbles: true,

                detail: {

                    constellationID:

                        activeConstellation.id,

                    connections:

                        getUserConnections()

                }

            }

        )

    );

}


/* ==========================================
   12. STAR SELECTION AND CONNECTIONS
========================================== */

function selectStar(id) {

    const s = starMap.get(

        String(id)

    );


    if (!s) {

        return;

    }


    const first = selectedStar;


    /* ======================================
       Select first star
       or deselect selected star
    ====================================== */

    if (

        first === null ||

        first === s.id

    ) {

        selectedStar =

            first === null

                ? s.id

                : null;


        paintStars();

        return;

    }


    /* ======================================
       Create connection
    ====================================== */

    selectedStar = null;


    const pair = [

        first,

        s.id

    ];


    const key = connectionKey(pair);


    /* Prevent duplicate connections
       in either direction */

    if (

        userConnections.some(

            p => connectionKey(p) === key

        )

    ) {

        paintStars();

        return;

    }


    /* Store new participant connection */

    userConnections.push(pair);


    /* Draw blue line */

    drawLine(

        pair,

        userLayer,

        false

    );


    /* Update star appearance */

    paintStars();


    /* Trigger automatic saving */

    notifyDrawingChanged();

}


/* ==========================================
   13. UNDO LAST CONNECTION
========================================== */

function undoConnection() {

    closePicker();


    selectedStar = null;


    const removed =

        userConnections.pop();


    repaint();


    if (removed) {

        notifyDrawingChanged();

    }

}


/* ==========================================
   14. CLEAR ALL PARTICIPANT CONNECTIONS

   Western reference lines remain unchanged.
========================================== */

function clearConnections() {

    closePicker();


    selectedStar = null;


    const changed =

        userConnections.length > 0;


    userConnections = [];


    repaint();


    if (changed) {

        notifyDrawingChanged();

    }

}


/* ==========================================
   15. OVERLAPPING STAR SELECTION

   Preserve astronomical coordinates.

   When multiple stars are too close
   together, allow participants to choose
   the intended star.
========================================== */

function chooseStar(options) {

    const dialog = document.createElement(

        "dialog"

    );


    /* ======================================
       Fallback for older browsers
    ====================================== */

    if (!dialog.showModal) {

        const n = window.prompt(

            "Choose a star by position:\n" +

            options.map(

                (o, i) =>

                    (i + 1) +

                    ". " +

                    o.label

            ).join("\n")

        );


        if (options[Number(n) - 1]) {

            selectStar(

                options[Number(n) - 1].s.id

            );

        }


        return;

    }


    picker = dialog;


    /* ======================================
       Dialog appearance
    ====================================== */

    dialog.style.cssText = `

        background: #19212f;

        color: white;

        border: 1px solid #60708a;

        border-radius: 14px;

        padding: 20px;

        width: min(80vw, 320px);

        font: inherit;

    `;


    /* Dialog title */

    const title = document.createElement(

        "strong"

    );


    title.textContent =

        "Which nearby star did you mean?";


    dialog.appendChild(title);


    /* ======================================
       Generate star selection buttons
    ====================================== */

    for (const option of [

        ...options,

        {

            label: "Cancel"

        }

    ]) {

        const button = document.createElement(

            "button"

        );


        button.type = "button";


        button.style.cssText = `

            display: block;

            width: 100%;

            min-height: 48px;

            margin-top: 12px;

            border: 0;

            border-radius: 8px;

            background: #334560;

            color: white;

            font: inherit;

            cursor: pointer;

        `;


        /* Identify an already selected star */

        button.textContent =

            option.label +

            (

                option.s?.id === selectedStar

                    ? " (selected)"

                    : ""

            );


        /* Handle participant selection */

        button.addEventListener(

            "click",

            () => {

                closePicker();


                if (option.s) {

                    selectStar(

                        option.s.id

                    );

                }

            }

        );


        dialog.appendChild(button);

    }


    /* ======================================
       Allow cancellation without changing
       the participant drawing.
    ====================================== */

    dialog.addEventListener(

        "cancel",

        e => {

            e.preventDefault();

            closePicker();

        }

    );


    document.body.appendChild(dialog);

    dialog.showModal();

}


/* ==========================================
   16. POINTER INTERACTION

   Supports:
   - Mouse
   - Touchscreen
   - Apple Pencil

   Convert screen coordinates into SVG
   coordinates using the current scale.
========================================== */

starfield.addEventListener(

    "pointerdown",

    event => {

        /* Ignore invalid interactions */

        if (

            !activeConstellation ||

            picker ||

            !event.isPrimary ||

            event.button !== 0

        ) {

            return;

        }


        /* ==================================
           Convert pointer coordinates
        ================================== */

        const matrix =

            starfield.getScreenCTM();


        if (!matrix) {

            return;

        }


        const pt =

            starfield.createSVGPoint();


        pt.x = event.clientX;

        pt.y = event.clientY;


        const pos =

            pt.matrixTransform(

                matrix.inverse()

            );


        /* ==================================
           Calculate distance to each star
        ================================== */

        const distance = s =>

            Math.hypot(

                s.x - pos.x,

                s.y - pos.y

            );


        /* Sort stars by pointer distance */

        const ordered = [

            ...starMap.values()

        ].sort(

            (a, b) =>

                distance(a) -

                distance(b)

        );


        const nearest = ordered[0];


        /* Ignore empty sky */

        if (

            !nearest ||

            distance(nearest) > 14

        ) {

            return;

        }


        event.preventDefault();


        /* ==================================
           Detect visually overlapping stars
        ================================== */

        const nearby = ordered.filter(

            s =>

                Math.hypot(

                    s.x - nearest.x,

                    s.y - nearest.y

                ) < 14

        );


        /* ==================================
           Normal isolated star

           No popup required.
        ================================== */

        if (nearby.length === 1) {

            return selectStar(

                nearest.id

            );

        }


        /* ==================================
           Determine relative star positions
        ================================== */

        const xs = nearby.map(

            s => s.x

        );


        const ys = nearby.map(

            s => s.y

        );


        const horizontal =

            Math.max(...xs) -

            Math.min(...xs)

            >

            Math.max(...ys) -

            Math.min(...ys);


        const axis = horizontal

            ? "x"

            : "y";


        nearby.sort(

            (a, b) =>

                a[axis] -

                b[axis]

        );


        /* ==================================
           Two overlapping stars

           Determine whether the participant
           should select left/right or
           upper/lower.
        ================================== */

        if (nearby.length === 2) {

            const names = horizontal

                ? [

                    "Left star",

                    "Right star"

                ]

                : [

                    "Upper star",

                    "Lower star"

                ];


            return chooseStar(

                nearby.map(

                    (s, i) => ({

                        s,

                        label: names[i]

                    })

                )

            );

        }


        /* ==================================
           Three overlapping stars

           Handles the close Taurus cluster.
        ================================== */

        if (

            nearby.length === 3 &&

            horizontal

        ) {

            const leftPair =

                nearby[1].x -

                nearby[0].x

                <

                nearby[2].x -

                nearby[1].x;


            const single = leftPair

                ? nearby.pop()

                : nearby.shift();


            /* Sort the close pair vertically */

            nearby.sort(

                (a, b) => a.y - b.y

            );


            return chooseStar([

                {

                    s: nearby[0],

                    label: leftPair

                        ? "Upper left star"

                        : "Upper right star"

                },

                {

                    s: nearby[1],

                    label: leftPair

                        ? "Lower left star"

                        : "Lower right star"

                },

                {

                    s: single,

                    label: leftPair

                        ? "Right star"

                        : "Left star"

                }

            ]);

        }


        /* ==================================
           General fallback for larger
           overlapping star groups
        ================================== */

        chooseStar(

            nearby.map(

                (s, i) => ({

                    s,

                    label:

                        (

                            horizontal

                                ? "From left: "

                                : "From top: "

                        )

                        + (i + 1)

                })

            )

        );

    },

    {

        passive: false

    }

);


/* ==========================================
   END OF CONSTELLATION DRAWING SYSTEM
========================================== */