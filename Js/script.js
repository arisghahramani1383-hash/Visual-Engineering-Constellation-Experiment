
const condition = document.body.dataset.condition;


/* Sections */

const setupSection =
    document.getElementById("setup-section");

const instructionsSection =
    document.getElementById("instructions-section");

const drawingSection =
    document.getElementById("drawing-section");

const breakSection =
    document.getElementById("break-section");

const completionSection =
    document.getElementById("completion-section");


/* Registration */

const participantForm =
    document.getElementById("participant-form");

const participantInput =
    document.getElementById("participant-id");

const datasetInput =
    document.getElementById("dataset");

const setupError =
    document.getElementById("setup-error");


/* Experiment controls */

const beginButton =
    document.getElementById("begin-test");

const delayedButton =
    document.getElementById("begin-delayed-test");

const undoButton =
    document.getElementById("undo-button");

const clearButton =
    document.getElementById("clear-button");

const nextButton =
    document.getElementById("next-button");

const answerInput =
    document.getElementById("constellation-answer");


/* Progress */

const phaseLabel =
    document.getElementById("test-phase");

const datasetLabel =
    document.getElementById("current-dataset");

const progressText =
    document.getElementById("progress-text");

const progressBar =
    document.getElementById("progress-bar");

const referenceLegend =
    document.getElementById("reference-legend-item");


/* Experiment variables */

let participantID = "";
let experimentID = "";
let selectedSet = "";

let constellations = [];

let currentIndex = 0;

let familiarityRating = null;

let phase = "immediate";

let immediateResults = [];
let delayedResults = [];

let taskStartTime = 0;

let breakStartedAt = 0;
let delayedStartedAt = 0;


/* Display one section */

function showSection(section) {

    [

        setupSection,
        instructionsSection,
        drawingSection,
        breakSection,
        completionSection

    ].forEach(item => {

        item.hidden = true;

    });

    section.hidden = false;

    window.scrollTo(0, 0);

}


/* Load constellation dataset */

async function loadDataset() {

    const response = await fetch(

        `./Data/set${selectedSet}.json`

    );

    if (!response.ok) {

        throw new Error(
            "Dataset could not be loaded."
        );

    }

    const data = await response.json();

    constellations = Array.isArray(data)
        ? data
        : data.constellations;


    if (

        !Array.isArray(constellations) ||
        constellations.length !== 6

    ) {

        throw new Error(
            "The dataset must contain six constellations."
        );

    }


    const validData = constellations.every(

        constellation =>

            Array.isArray(constellation.stars) &&
            Array.isArray(constellation.westernLines) &&
            Array.isArray(constellation.chineseLines) &&
            constellation.westernName &&
            constellation.chineseName

    );

    if (!validData) {

        throw new Error(
            "Invalid constellation data."
        );

    }

}


/* Reset experiment variables */

function resetExperiment() {

    currentIndex = 0;

    phase = "immediate";

    immediateResults = [];

    delayedResults = [];

    taskStartTime = 0;

    breakStartedAt = 0;

    delayedStartedAt = 0;

}


/* Participant registration */

participantForm.addEventListener(
    "submit",
    async event => {

        event.preventDefault();

        setupError.textContent = "";

        participantID = participantInput.value
            .trim()
            .toUpperCase();

        selectedSet = datasetInput.value;


        if (!/^P[0-9]{3}$/.test(participantID)) {

            setupError.textContent =
                "Enter your assigned ID, e.g. P001.";

            return;

        }


        if (!["6A", "6B"].includes(selectedSet)) {

            setupError.textContent =
                "Please select your assigned dataset.";

            return;

        }


        const submitButton =
            participantForm.querySelector(
                'button[type="submit"]'
            );

        if (submitButton) {

            submitButton.disabled = true;

        }


        try {

            await loadDataset();

            experimentID =
                participantID + "-" + Date.now();

            resetExperiment();

            familiarityRating = null;


            /* Save active participant */

            sessionStorage.setItem(

                "activeParticipant",

                JSON.stringify({

                    participantID: participantID,

                    condition: condition,

                    dataset: selectedSet,

                    experimentID: experimentID,

                    familiarityRating: null,

                    questionnaireCompleted: false

                })

            );


            /* Open initial questionnaire */

            window.location.href =
                "questionnaire.html";


        } catch (error) {

            setupError.textContent =
                "Error: " + error.message;

        } finally {

            if (submitButton) {

                submitButton.disabled = false;

            }

        }

    }

);


/* Resume after initial questionnaire */

async function resumeAfterQuestionnaire() {

    const parameters = new URLSearchParams(
        window.location.search
    );

    if (

        parameters.get("resume") !== "questionnaire"

    ) {

        return;

    }


    const submitButton =
        participantForm.querySelector(
            'button[type="submit"]'
        );

    if (submitButton) {

        submitButton.disabled = true;

    }


    try {

        const savedParticipant = JSON.parse(

            sessionStorage.getItem(
                "activeParticipant"
            )

        );


        /* Validate participant information */

        if (

            !savedParticipant ||

            !savedParticipant.questionnaireCompleted ||

            savedParticipant.condition !== condition ||

            !["6A", "6B"].includes(
                savedParticipant.dataset
            ) ||

            !/^P[0-9]{3}$/.test(
                savedParticipant.participantID
            ) ||

            !savedParticipant.experimentID ||

            !Number.isInteger(
                savedParticipant.familiarityRating
            ) ||

            savedParticipant.familiarityRating < 1 ||

            savedParticipant.familiarityRating > 10

        ) {

            throw new Error(
                "Invalid participant information."
            );

        }


        /* Restore participant information */

        participantID =
            savedParticipant.participantID;

        selectedSet =
            savedParticipant.dataset;

        experimentID =
            savedParticipant.experimentID;

        familiarityRating =
            savedParticipant.familiarityRating;


        participantInput.value = participantID;

        datasetInput.value = selectedSet;


        /* Reload constellation dataset */

        await loadDataset();

        resetExperiment();


        /* Remove resume parameter */

        window.history.replaceState(

            null,

            "",

            window.location.pathname

        );


        /* Continue to experiment instructions */

        showSection(instructionsSection);


    } catch (error) {

        console.error(error);

        showSection(setupSection);

        setupError.textContent =
            "Unable to resume: " + error.message;

    } finally {

        if (submitButton) {

            submitButton.disabled = false;

        }

    }

}


/* Begin immediate test */

beginButton.addEventListener("click", () => {

    phase = "immediate";

    currentIndex = 0;

    showSection(drawingSection);

    displayConstellation();

});


/* Display current constellation */

function displayConstellation() {

    const constellation =
        constellations[currentIndex];


    document.getElementById(
        "western-constellation-name"
    ).textContent = constellation.westernName;


    /* Western reference only during WR immediate test */

    const showReference =

        condition === "WR" &&
        phase === "immediate";


    phaseLabel.textContent =

        phase === "immediate"

            ? "Immediate Test"

            : "Delayed Test";


    datasetLabel.textContent =
        "Set " + selectedSet;


    progressText.textContent =
        `${currentIndex + 1} / ${constellations.length}`;


    progressBar.style.width =

        `${(currentIndex + 1) /
        constellations.length * 100}%`;


    referenceLegend.hidden = !showReference;


    answerInput.value = "";


    nextButton.textContent =

        currentIndex === constellations.length - 1

            ? "Finish Test →"

            : "Next Constellation →";


    loadDrawing(
        constellation,
        showReference
    );


    taskStartTime = performance.now();

}


/* Undo drawing */

undoButton.addEventListener("click", () => {

    undoConnection();

});


/* Clear drawing */

clearButton.addEventListener("click", () => {

    clearConnections();

});


/* Submit current constellation */

nextButton.addEventListener("click", () => {

    const constellation =
        constellations[currentIndex];

    const connections =
        getUserConnections();

    const nameAnswer =
        answerInput.value.trim();


    const result = calculateScore(

        connections,

        constellation,

        nameAnswer

    );


    result.phase = phase;

    result.taskNumber = currentIndex + 1;


    result.timeSeconds = Number(

        ((performance.now() - taskStartTime) / 1000)

            .toFixed(2)

    );


    if (phase === "immediate") {

        immediateResults.push(result);

    } else {

        delayedResults.push(result);

    }


    currentIndex++;


    if (currentIndex < constellations.length) {

        displayConstellation();

        return;

    }


    if (phase === "immediate") {

        breakStartedAt = Date.now();

        saveResults(false);

        showSection(breakSection);

    } else {

        finishExperiment();

    }

});


/* Begin delayed test */

delayedButton.addEventListener("click", () => {

    delayedStartedAt = Date.now();

    phase = "delayed";

    currentIndex = 0;

    showSection(drawingSection);

    displayConstellation();

});


/* Finish experiment */

function finishExperiment() {

    const immediateScore =
        averageScore(immediateResults);

    const delayedScore =
        averageScore(delayedResults);


    document.getElementById(
        "immediate-score"
    ).textContent = immediateScore + "%";


    document.getElementById(
        "delayed-score"
    ).textContent = delayedScore + "%";


    saveResults(true);

    showSection(completionSection);

}


/* Save participant results */

function saveResults(completed) {

    const resultData = {

        experimentID: experimentID,

        participantID: participantID,

        condition: condition,

        dataset: selectedSet,


        /* Initial questionnaire */

        familiarityRating: familiarityRating,

        questionnaireCompleted:
            Number.isInteger(familiarityRating) &&
            familiarityRating >= 1 &&
            familiarityRating <= 10,


        /* Constellation systems */

        referenceSystem: "Western",

        targetSystem: "Chinese",


        /* Drawing results */

        immediateResults: immediateResults,

        delayedResults: delayedResults,

        immediateScore:
            averageScore(immediateResults),

        delayedScore:
            averageScore(delayedResults),

        immediateNameScore:
            averageNameScore(immediateResults),

        delayedNameScore:
            averageNameScore(delayedResults),


        /* Break duration */

        breakDurationSeconds:

            delayedStartedAt && breakStartedAt

                ? (delayedStartedAt - breakStartedAt) / 1000

                : null,


        /* Completion status */

        completed: completed,

        surveyCompleted: false,

        savedAt: new Date().toISOString()

    };


    try {

        const savedResults = JSON.parse(

            localStorage.getItem(
                "groupBResults"
            ) || "[]"

        );


        const existingIndex =
            savedResults.findIndex(

                result =>
                    result.experimentID === experimentID

            );


        if (existingIndex !== -1) {

            savedResults[existingIndex] = resultData;

        } else {

            savedResults.push(resultData);

        }


        localStorage.setItem(

            "groupBResults",

            JSON.stringify(savedResults)

        );


        localStorage.setItem(

            "currentExperimentID",

            experimentID

        );


    } catch (error) {

        console.error("Saving failed:", error);

        alert(

            "Your results could not be saved. " +

            "Please notify the researcher."

        );

    }

}


/* Initial page */

showSection(setupSection);


/* Check for completed initial questionnaire */

resumeAfterQuestionnaire();
