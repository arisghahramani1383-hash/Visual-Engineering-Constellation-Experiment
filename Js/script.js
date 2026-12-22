"use strict";

/* ==========================================
   GROUP B — CONSTELLATION EXPERIMENT
   COUNTERBALANCED TWO-DAY PROCEDURE

   WR → NR
   NR → WR

   24-hour recommended interval
   No countdown access restriction
========================================== */


/* ==========================================
   1. ELEMENTS AND STORAGE
========================================== */

const el = id => document.getElementById(id);

const answerInput = el("constellation-answer");
const breakSection = el("break-section");

const sessionKey = "activeParticipant";
const resultsKey = "groupBResults";
const registrationsKey = "groupBRegistrations";

const now = () => new Date().toISOString();

const round = n => Number(n.toFixed(2));

const read = key =>
    JSON.parse(localStorage.getItem(key) || "[]");

const active = () =>
    JSON.parse(sessionStorage.getItem(sessionKey) || "null");


/* ==========================================
   2. EXPERIMENT VARIABLES
========================================== */

let user;
let record;
let fields;
let phase;
let screen;

let experimentReady = false;

let started = null;
let clock = null;


/* ==========================================
   3. GENERAL UTILITIES
========================================== */

function check(ok, message) {

    if (!ok) {

        throw new Error(message);

    }

}


function show(name) {

    screen = name;

    for (const id of [

        "setup",
        "instructions",
        "drawing",
        "review",
        "break",
        "completion"

    ]) {

        el(id + "-section").hidden = id !== name;

    }

    window.scrollTo(0, 0);

}


function fail(error) {

    console.error(error);

    experimentReady = false;

    started = null;

    clearInterval(clock);

    show("setup");

    el("setup-status").textContent =
        "Experiment paused";

    el("setup-error").textContent =

        error.message +

        " Contact the researcher before continuing.";

}


function guard(fn) {

    return event => {

        if (!experimentReady) {

            event?.preventDefault?.();

            return;

        }

        try {

            fn(event);

        } catch (error) {

            event?.preventDefault?.();

            fail(error);

        }

    };

}


/* ==========================================
   4. PARTICIPANT VALIDATION
========================================== */

function matches(p) {

    return p && [

        "participantID",
        "experimentID",
        "condition",
        "dataset"

    ].every(k => p[k] === user[k]);

}


function registration() {

    const rows = read(registrationsKey).filter(

        p => p.participantID === user.participantID

    );

    check(

        rows.length === 1 &&

        matches(rows[0]) &&

        rows[0].allocationStatus === "assigned" &&

        rows[0].questionnaireCompleted &&

        matches(active()),

        "Registration or login changed."

    );

    return rows[0];

}


function stored(rows) {

    const found = rows.filter(

        r =>

            r.experimentID === user.experimentID ||

            r.participantID === user.participantID

    );

    check(

        found.length <= 1 &&

        (!found.length || matches(found[0])),

        "Duplicate or conflicting participant record."

    );

    return found[0];

}


/* ==========================================
   5. PERSISTENT DATA STORAGE
========================================== */

function save() {

    registration();

    const rows = read(resultsKey);

    const old = stored(rows);

    check(

        old

            ? old.revision === record.revision &&
            !old.completed

            : record.revision === 0,

        "Record changed or was deleted in another tab."

    );

    const next = {

        ...record,

        revision: record.revision + 1,

        savedAt: now()

    };

    if (old) {

        rows[rows.indexOf(old)] = next;

    } else {

        rows.push(next);

    }

    localStorage.setItem(

        resultsKey,

        JSON.stringify(rows)

    );

    record = next;

}


/* ==========================================
   6. CREATE NEW EXPERIMENT RECORD
========================================== */

function newRecord(p) {

    const r = {

        recordVersion: 3,

        revision: 0,

        createdAt: now(),


        /* Participant information */

        participantID: p.participantID,

        experimentID: p.experimentID,

        condition: p.condition,

        dataset: p.dataset,


        /* Questionnaire information */

        generalFamiliarity:
            p.generalFamiliarity,

        westernFamiliarity:
            p.westernFamiliarity,

        chineseFamiliarity:
            p.chineseFamiliarity,

        questionnaireCompleted: true,

        questionnaireCompletedAt:
            p.questionnaireCompletedAt,


        /* Constellation systems */

        referenceSystem: "Western",

        targetSystem: "Chinese",


        /* Session timestamps */

        day1StartedAt: null,

        day1CompletedAt: null,

        delayedStartedAt: null,

        day2CompletedAt: null,


        /* Retention measurements */

        breakDurationSeconds: null,

        retentionIntervalSeconds: null,

        retentionIntervalHours: null,


        /* Completion information */

        completed: false,

        surveyCompleted: false

    };


    /* Independent records for both sessions */

    for (const key of ["immediate", "delayed"]) {

        r[key + "Tasks"] = fields.map(

            (f, i) => ({

                constellationID: f.id,

                taskNumber: i + 1,

                connections: [],

                nameAnswer: "",

                timeSeconds: 0,

                visitCount: 0,

                revisitCount: 0,

                visited: false,

                reviewed: false,

                firstVisitedAt: null,

                lastVisitedAt: null,

                lastSavedAt: null

            })

        );

        r[key + "Results"] = [];

        r[key + "Screen"] = "instructions";

        r[key + "CurrentIndex"] = 0;

        for (const suffix of [

            "Score",

            "NameScore",

            "TotalTimeSeconds"

        ]) {

            r[key + suffix] = null;

        }

    }

    return r;

}


/* ==========================================
   7. COUNTERBALANCED CONDITION LOGIC

   DAY 1:
   WR = Reference visible
   NR = Reference hidden

   DAY 2:
   WR = Reference hidden
   NR = Reference visible
========================================== */

const firstDay = () =>

    phase === "immediate";


const withReference = () =>

    firstDay()

        ? user.condition === "WR"

        : user.condition === "NR";


const tasks = () =>

    record[phase + "Tasks"];


const index = () =>

    record[phase + "CurrentIndex"];


/* ==========================================
   8. EXPERIMENT INSTRUCTIONS
========================================== */

function instructions() {

    el("instruction-phase").textContent =

        firstDay()

            ? "DAY 1 — IMMEDIATE TEST"

            : "DAY 2 — DELAYED TEST";


    /* Show reference instructions only when
       references are actually displayed. */

    el("reference-instructions").hidden =

        !withReference();


    el("instruction-description").textContent =

        "You will see six star fields " +

        (withReference() ? "with" : "without") +

        " Western reference lines. " +

        "Reconstruct the Chinese constellations you learned.";


    el("begin-test").textContent =

        firstDay()

            ? "Begin Immediate Test →"

            : "Begin Delayed Test →";


    show("instructions");

}


/* ==========================================
   9. DISPLAY CONSTELLATION
========================================== */

function draw() {

    const i = index();

    const f = fields[i];

    const t = tasks()[i];


    /* Constellation information */

    el("western-constellation-name").textContent =

        f.westernName;


    el("test-phase").textContent =

        firstDay()

            ? "Immediate Test"

            : "Delayed Test";


    el("current-dataset").textContent =

        "Set " + user.dataset;


    /* Progress indicator */

    el("progress-text").textContent =

        (i + 1) + " / 6";


    el("progress-bar").style.width =

        (i + 1) / 6 * 100 + "%";


    /* Correct reference legend */

    el("reference-legend-item").hidden =

        !withReference();


    /* Restore previous answer */

    answerInput.value = t.nameAnswer;


    /* Load the correct drawing condition */

    loadDrawing(

        f,

        withReference(),

        t.connections

    );


    /* Navigation controls */

    el("previous-button").disabled =

        i === 0;


    el("next-button").textContent =

        i === 5

            ? "Review & Submit →"

            : "Next Constellation →";


    show("drawing");


    /* Start active task timer */

    started = document.hidden

        ? null

        : performance.now();

}


/* ==========================================
   10. RECORD TASK VISIT
========================================== */

function visit(i) {

    const t = tasks()[i];

    t.visited = true;

    t.visitCount++;

    t.revisitCount = t.visitCount - 1;

    t.firstVisitedAt ||= now();

    t.lastVisitedAt = now();


    record[phase + "CurrentIndex"] = i;

    record[phase + "Screen"] = "drawing";


    save();

    draw();

}


/* ==========================================
   11. AUTOSAVE CURRENT TASK
========================================== */

function saveCurrentTask() {

    if (

        !experimentReady ||

        screen !== "drawing"

    ) {

        return;

    }


    const t = tasks()[index()];

    const time = performance.now();


    /* Accumulate active drawing time */

    if (started !== null) {

        t.timeSeconds +=

            (time - started) / 1000;

    }


    started = document.hidden

        ? null

        : time;


    /* Save drawing and name answer */

    t.connections = getUserConnections();

    t.nameAnswer = answerInput.value;

    t.lastSavedAt = now();


    save();


    el("save-status").textContent =

        "✓ Progress saved";


    el("save-status").dataset.state =

        "saved";

}


/* ==========================================
   12. REVIEW SCREEN
========================================== */

function review() {

    started = null;


    el("submit-session-button").textContent =

        firstDay()

            ? "Submit Day 1 →"

            : "Submit Day 2 →";


    show("review");

}


/* ==========================================
   13. DAY 1 COMPLETION

   Recommended Day 2 time is exactly
   24 hours after Day 1 submission.

   The button remains available.
========================================== */

function countdown() {

    show("break");


    el("break-participant-id").textContent =

        user.participantID;


    const panel = document.createElement(

        "section"

    );


    panel.className = "retention-countdown";


    panel.innerHTML = `

        <h2>Recommended Day 2 session</h2>

        <div class="retention-clock" role="timer">

            <strong id="remaining"></strong>

        </div>

        <p
            class="retention-date"
            id="recommended">
        </p>

        <p class="retention-note">

            You may start earlier if instructed
            by the researcher.

        </p>

        <button
            type="button"
            id="retention-session-button"
            class="primary-button retention-button">

            Begin Day 2

        </button>

    `;


    el("day1-home-button").before(panel);


    /* Exactly 24 hours after submission */

    const due =

        Date.parse(record.day1CompletedAt)

        + 86400000;


    panel.querySelector(

        "#recommended"

    ).textContent =

        new Date(due).toLocaleString();


    /* Update countdown */

    function tick() {

        const n = Math.max(

            0,

            Math.ceil(

                (due - Date.now()) / 1000

            )

        );


        panel.querySelector(

            "#remaining"

        ).textContent =

            [

                Math.floor(n / 3600),

                Math.floor(n / 60) % 60,

                n % 60

            ]

                .map(

                    v => String(v).padStart(2, "0")

                )

                .join(" : ");


        if (!n) {

            clearInterval(clock);

        }

    }


    clock = setInterval(tick, 1000);

    tick();


    /* Always allow access to Day 2 */

    panel.querySelector(

        "#retention-session-button"

    ).addEventListener("click", () => {

        window.location.href = "login.html";

    });

}


/* ==========================================
   14. FINAL COMPLETION
========================================== */

function finish() {

    if (record.surveyCompleted) {

        sessionStorage.removeItem(sessionKey);

        window.location.replace("index.html");

        return;

    }


    el("immediate-score").textContent =

        record.immediateScore + "%";


    el("delayed-score").textContent =

        record.delayedScore + "%";


    show("completion");

}


/* ==========================================
   15. SESSION SUBMISSION AND SCORING
========================================== */

function submit() {

    if (

        screen !== "review" ||

        record.completed

    ) {

        return;

    }


    /* Verify all six tasks */

    check(

        tasks().length === 6 &&

        tasks().every(

            t => t.visited && t.reviewed

        ),

        "Incomplete session."

    );


    /* Generate final scored results */

    const results = tasks().map(

        (t, i) => ({

            ...calculateScore(

                t.connections,

                fields[i],

                t.nameAnswer.trim()

            ),


            /* Actual experimental phase */

            phase,

            taskNumber: i + 1,


            /* Actual reference visibility */

            referenceShown: withReference(),


            /* Performance measurements */

            timeSeconds: round(t.timeSeconds),

            visitCount: t.visitCount,

            revisitCount: t.revisitCount,

            firstVisitedAt: t.firstVisitedAt,

            lastVisitedAt: t.lastVisitedAt

        })

    );


    /* Save results independently */

    record[phase + "Results"] = results;


    record[phase + "Score"] =

        averageScore(results);


    record[phase + "NameScore"] =

        averageNameScore(results);


    record[phase + "TotalTimeSeconds"] =

        round(

            tasks().reduce(

                (a, t) => a + t.timeSeconds,

                0

            )

        );


    record[phase + "Screen"] =

        "completed";


    /* Day 1 submission */

    if (firstDay()) {

        record.day1CompletedAt = now();

        save();

        countdown();

    }


    /* Day 2 submission */

    else {

        record.day2CompletedAt = now();

        record.completed = true;

        save();

        finish();

    }

}


/* ==========================================
   16. BUTTON EVENT HELPER
========================================== */

function on(id, fn) {

    el(id).addEventListener(

        "click",

        guard(fn)

    );

}


/* ==========================================
   17. BEGIN TEST
========================================== */

on("begin-test", () => {

    if (screen !== "instructions") {

        return;

    }


    /* Beginning Day 1 */

    if (firstDay()) {

        record.day1StartedAt ||= now();

    }


    /* Beginning Day 2 */

    else if (!record.delayedStartedAt) {

        record.delayedStartedAt = now();


        /* Measure actual retention interval */

        const seconds = (

            Date.parse(record.delayedStartedAt)

            -

            Date.parse(record.day1CompletedAt)

        ) / 1000;


        check(

            seconds >= 0,

            "Check the device clock."

        );


        record.breakDurationSeconds =

            record.retentionIntervalSeconds =

            round(seconds);


        record.retentionIntervalHours =

            round(seconds / 3600);

    }


    visit(0);

});


/* ==========================================
   18. PREVIOUS CONSTELLATION
========================================== */

on("previous-button", () => {

    if (

        screen !== "drawing" ||

        index() === 0

    ) {

        return;

    }


    saveCurrentTask();

    visit(index() - 1);

});


/* ==========================================
   19. NEXT CONSTELLATION
========================================== */

on("next-button", () => {

    if (screen !== "drawing") {

        return;

    }


    saveCurrentTask();


    tasks()[index()].reviewed = true;


    /* Continue to next constellation */

    if (index() < 5) {

        visit(index() + 1);

    }


    /* Final constellation */

    else {

        record[phase + "Screen"] =

            "review";

        save();

        review();

    }

});


/* ==========================================
   20. REVIEW NAVIGATION
========================================== */

on("review-back-button", () => {

    if (screen === "review") {

        visit(5);

    }

});


on("submit-session-button", submit);


/* ==========================================
   21. DRAWING CONTROLS
========================================== */

on("undo-button", () => {

    undoConnection();

});


on("clear-button", () => {

    clearConnections();

});


/* ==========================================
   22. RETURN HOME AFTER DAY 1
========================================== */

on("day1-home-button", () => {

    sessionStorage.removeItem(sessionKey);

});


/* ==========================================
   23. CONTINUE TO FINAL SURVEY
========================================== */

on("continue-survey-button", event => {

    if (!record.completed) {

        return event.preventDefault();

    }


    registration();


    sessionStorage.setItem(

        sessionKey,

        JSON.stringify({

            ...user,

            stage: "survey-pending"

        })

    );

});


/* ==========================================
   24. AUTOMATIC PROGRESS SAVING
========================================== */

const autosave = guard(saveCurrentTask);


/* Save whenever drawing changes */

el("starfield").addEventListener(

    "drawingchange",

    autosave

);


/* Save whenever name answer changes */

answerInput.addEventListener(

    "input",

    autosave

);


/* Periodic saving */

setInterval(() => {

    if (!document.hidden) {

        autosave();

    }

}, 5000);


/* ==========================================
   25. BROWSER VISIBILITY AND IPAD SLEEP
========================================== */

document.addEventListener(

    "visibilitychange",

    () => {

        if (document.hidden) {

            autosave();

        }

        else if (screen === "drawing") {

            started = performance.now();

        }

    }

);


/* Save when leaving the page */

window.addEventListener(

    "pagehide",

    () => autosave()

);


/* Restore correct state when returning */

window.addEventListener(

    "pageshow",

    e => {

        if (e.persisted) {

            window.location.reload();

        }

    }

);


/* ==========================================
   26. MULTIPLE TAB PROTECTION
========================================== */

window.addEventListener(

    "storage",

    guard(e => {

        if (

            ![

                null,

                resultsKey,

                registrationsKey

            ].includes(e.key)

        ) {

            return;

        }


        registration();


        check(

            stored(read(resultsKey))?.revision ===

            record.revision,

            "This participant was changed elsewhere."

        );

    })

);


/* ==========================================
   27. INITIALIZE EXPERIMENT
========================================== */

async function initializeExperiment() {

    try {

        show("setup");


        /* Retrieve participant session */

        user = active();


        /* Validate participant allocation */

        check(

            user?.experimentID &&

            /^P[0-9]{3}$/.test(
                user.participantID
            ) &&

            ["WR", "NR"].includes(
                user.condition
            ) &&

            user.condition ===
            document.body.dataset.condition &&

            ["6A", "6B"].includes(
                user.dataset
            ),

            "Please log in again."

        );


        const p = registration();


        /* Load original constellation dataset */

        const response = await fetch(

            "./Data/set" + user.dataset + ".json"

        );


        check(

            response.ok,

            "Could not load star fields."

        );


        const data = await response.json();


        fields = Array.isArray(data)

            ? data

            : data.constellations;


        /* Validate constellation data */

        check(

            fields?.length === 6 &&

            new Set(

                fields.map(

                    f => String(f.id)

                )

            ).size === 6 &&

            fields.every(

                f =>

                    f.id != null &&

                    f.westernName &&

                    f.chineseName &&

                    [

                        f.stars,

                        f.westernLines,

                        f.chineseLines

                    ].every(

                        a =>

                            Array.isArray(a) &&

                            a.length

                    )

            ),

            "Invalid star data."

        );


        /* Retrieve previous experiment */

        record = stored(

            read(resultsKey)

        );


        /* Create new record if necessary */

        if (!record) {

            record = newRecord(p);

            save();

        }


        /* Validate saved record */

        check(

            record.recordVersion === 3 &&

            Number.isInteger(record.revision),

            "Incompatible saved record."

        );


        /* Validate both task collections */

        for (const key of [

            "immediate",

            "delayed"

        ]) {

            const list = record[key + "Tasks"];


            check(

                list?.length === 6 &&

                list.every(

                    (t, i) =>

                        t.constellationID ===

                        fields[i].id &&

                        Array.isArray(

                            t.connections

                        ) &&

                        typeof t.nameAnswer ===

                        "string" &&

                        Number.isFinite(

                            t.timeSeconds

                        )

                ),

                "Saved tasks do not match the dataset."

            );

        }


        /* ==================================
           DETERMINE CURRENT SESSION
        ================================== */

        phase = record.day1CompletedAt

            ? "delayed"

            : "immediate";


        /* Confirm successful Day 1 submission */

        if (!firstDay()) {

            check(

                record.immediateResults.length === 6 &&

                Number.isFinite(

                    Date.parse(

                        record.day1CompletedAt

                    )

                ),

                "Invalid Day 1 results."

            );

        }


        experimentReady = true;


        /* Both sessions finished */

        if (record.completed) {

            return finish();

        }


        /* Validate saved navigation position */

        check(

            !record.day2CompletedAt &&

            Number.isInteger(index()) &&

            tasks()[index()],

            "Invalid session progress."

        );


        /* ==================================
           RESTORE PREVIOUS SESSION SCREEN
        ================================== */

        switch (record[phase + "Screen"]) {

            case "instructions":

                instructions();

                break;


            case "drawing":

                draw();

                break;


            case "review":

                review();

                break;


            default:

                throw new Error(

                    "Unknown saved screen."

                );

        }

    } catch (error) {

        fail(error);

    }

}


/* ==========================================
   28. START APPLICATION
========================================== */

initializeExperiment();