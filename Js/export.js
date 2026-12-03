
const summaryButton =
    document.getElementById("export-summary");

const detailsButton =
    document.getElementById("export-details");

const backupButton =
    document.getElementById("export-backup");

const refreshButton =
    document.getElementById("refresh-data");

const resetButton =
    document.getElementById("reset-data");

const message =
    document.getElementById("export-message");

const tableBody =
    document.getElementById("participant-records");


/* Stored Data */

let participants = [];

let rawResults = [];

let rawQuestionnaires = [];


/* Display Status Message */

function showMessage(text, isError = false) {

    message.textContent = text;

    message.classList.toggle(
        "error",
        isError
    );

}


/* Read Local Storage */

function readStorage(key) {

    const data = JSON.parse(

        localStorage.getItem(key) || "[]"

    );

    if (!Array.isArray(data)) {

        throw new Error(
            "Invalid stored data: " + key
        );

    }

    return data;

}


/* Load Participant Records */

function loadParticipants() {

    try {

        rawResults = readStorage(
            "groupBResults"
        );

        rawQuestionnaires = readStorage(
            "groupBQuestionnaires"
        );


        const records = new Map();


        /* Initial Questionnaire Records */

        rawQuestionnaires.forEach(record => {

            if (record.experimentID) {

                records.set(

                    record.experimentID,

                    { ...record }

                );

            }

        });


        /* Merge Experiment and Survey Results */

        rawResults.forEach(record => {

            if (!record.experimentID) {

                return;

            }


            const existing =
                records.get(record.experimentID) || {};


            records.set(

                record.experimentID,

                {

                    ...existing,

                    ...record

                }

            );

        });


        participants = Array.from(
            records.values()
        );


        participants.sort((a, b) =>

            String(a.participantID || "")
                .localeCompare(
                    String(b.participantID || "")
                )

        );


        updateDashboard();

        renderParticipantTable();

        showMessage("");

        return true;


    } catch (error) {

        console.error(error);

        participants = [];

        updateDashboard();

        renderParticipantTable();

        showMessage(

            "Unable to load data: " + error.message,

            true

        );

        return false;

    }

}


/* Update Dashboard Statistics */

function updateDashboard() {

    document.getElementById(
        "total-participants"
    ).textContent = participants.length;


    document.getElementById(
        "completed-participants"
    ).textContent = participants.filter(

        participant => participant.completed === true

    ).length;


    document.getElementById(
        "wr-count"
    ).textContent = participants.filter(

        participant => participant.condition === "WR"

    ).length;


    document.getElementById(
        "nr-count"
    ).textContent = participants.filter(

        participant => participant.condition === "NR"

    ).length;


    summaryButton.disabled =
        participants.length === 0;


    backupButton.disabled =
        participants.length === 0;


    detailsButton.disabled =
        !participants.some(participant =>

            (participant.immediateResults || []).length > 0 ||

            (participant.delayedResults || []).length > 0

        );

}


/* Determine Participant Status */

function getStatus(participant) {

    if (participant.surveyCompleted) {

        return "Complete";

    }


    if (participant.completed) {

        return "Survey pending";

    }


    if (

        (participant.immediateResults || []).length > 0

    ) {

        return "Experiment pending";

    }


    return "Questionnaire only";

}


/* Display Score */

function displayScore(score) {

    if (

        score === null ||

        score === undefined ||

        score === ""

    ) {

        return "—";

    }

    return score + "%";

}


/* Render Participant Table */

function renderParticipantTable() {

    tableBody.innerHTML = "";


    if (participants.length === 0) {

        const row =
            document.createElement("tr");

        const cell =
            document.createElement("td");


        cell.colSpan = 7;

        cell.textContent =
            "No participant records found.";


        row.appendChild(cell);

        tableBody.appendChild(row);

        return;

    }


    participants.forEach(participant => {

        const row =
            document.createElement("tr");

        const status =
            getStatus(participant);


        const values = [

            participant.participantID,

            participant.condition,

            participant.dataset,

            participant.familiarityRating ?? "—",

            displayScore(

                participant.immediateResults?.length

                    ? participant.immediateScore

                    : null

            ),

            displayScore(

                participant.delayedResults?.length

                    ? participant.delayedScore

                    : null

            ),

            status

        ];


        values.forEach((value, index) => {

            const cell =
                document.createElement("td");


            cell.textContent =
                value ?? "—";


            if (index === 6) {

                cell.className =

                    status === "Complete"

                        ? "status-complete"

                        : "status-pending";

            }


            row.appendChild(cell);

        });


        tableBody.appendChild(row);

    });

}


/* Safely Format CSV Values */

function escapeCSV(value) {

    if (

        value === null ||

        value === undefined

    ) {

        return '""';

    }


    let text = typeof value === "object"

        ? JSON.stringify(value)

        : String(value);


    /* Protect Excel from formula injection */

    if (

        typeof value === "string" &&

        /^[\s]*[=+\-@]/.test(text)

    ) {

        text = "'" + text;

    }


    return '"' +

        text.replace(/"/g, '""') +

        '"';

}


/* Convert Rows to CSV */

function createCSV(headers, rows) {

    const lines = [

        headers.map(escapeCSV).join(","),

        ...rows.map(row =>

            row.map(escapeCSV).join(",")

        )

    ];


    /* UTF-8 BOM for Excel compatibility */

    return "\uFEFF" + lines.join("\r\n");

}


/* Download File */

function downloadFile(
    content,
    filename,
    fileType
) {

    const blob = new Blob(

        [content],

        { type: fileType }

    );


    const url =
        URL.createObjectURL(blob);


    const link =
        document.createElement("a");


    link.href = url;

    link.download = filename;


    document.body.appendChild(link);

    link.click();

    link.remove();


    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 60000);


    showMessage(

        "Export prepared: " + filename

    );

}


/* Filename Timestamp */

function getTimestamp() {

    return new Date()

        .toISOString()

        .replace(/[:.]/g, "-");

}


/* Retrieve All Survey Questions */

function getSurveyQuestions() {

    const questionMap = new Map();


    participants.forEach(participant => {

        const answers =
            participant.surveyAnswers || [];


        answers.forEach(answer => {

            const key = JSON.stringify([

                answer.questionID,

                answer.questionText

            ]);


            questionMap.set(

                key,

                {

                    id: answer.questionID,

                    text: answer.questionText

                }

            );

        });

    });


    return Array.from(

        questionMap.values()

    );

}


/* Export Participant Summary */

function exportSummary() {

    if (!loadParticipants()) {

        return;

    }


    if (participants.length === 0) {

        showMessage("No participant data to export.");

        return;

    }


    const surveyQuestions =
        getSurveyQuestions();


    const headers = [

        "Experiment ID",

        "Participant ID",

        "Condition",

        "Dataset",

        "Familiarity (1-10)",

        "Questionnaire Completed",

        "Immediate Score (%)",

        "Delayed Score (%)",

        "Immediate Name Score (%)",

        "Delayed Name Score (%)",

        "Break Duration (seconds)",

        "Immediate Tasks Completed",

        "Delayed Tasks Completed",

        "Experiment Completed",

        "Survey Completed",

        ...surveyQuestions.map(question =>

            question.id + " - " + question.text

        ),

        "Additional Comments",

        "Questionnaire Completed At",

        "Experiment Saved At",

        "Survey Completed At"

    ];


    const rows = participants.map(participant => {

        const surveyValues =
            surveyQuestions.map(question => {

                const answer =
                    (participant.surveyAnswers || [])
                        .find(item =>

                            item.questionID === question.id &&

                            item.questionText === question.text

                        );


                return answer?.answer ?? "";

            });


        return [

            participant.experimentID,

            participant.participantID,

            participant.condition,

            participant.dataset,

            participant.familiarityRating,

            participant.questionnaireCompleted === true,

            participant.immediateResults?.length

                ? participant.immediateScore

                : "",

            participant.delayedResults?.length

                ? participant.delayedScore

                : "",

            participant.immediateResults?.length

                ? participant.immediateNameScore

                : "",

            participant.delayedResults?.length

                ? participant.delayedNameScore

                : "",

            participant.breakDurationSeconds,

            (participant.immediateResults || []).length,

            (participant.delayedResults || []).length,

            participant.completed === true,

            participant.surveyCompleted === true,

            ...surveyValues,

            participant.additionalComments,

            participant.questionnaireCompletedAt,

            participant.savedAt,

            participant.surveyCompletedAt

        ];

    });


    downloadFile(

        createCSV(headers, rows),

        "GroupB_ParticipantSummary_" +
        getTimestamp() + ".csv",

        "text/csv;charset=utf-8;"

    );

}


/* Export Individual Constellation Results */

function exportDetails() {

    if (!loadParticipants()) {

        return;

    }


    const headers = [

        "Experiment ID",

        "Participant ID",

        "Condition",

        "Dataset",

        "Familiarity (1-10)",

        "Phase",

        "Task Number",

        "Constellation ID",

        "Western Constellation",

        "Chinese Constellation",

        "Correct Connections (TP)",

        "Incorrect Connections (FP)",

        "Missed Connections (FN)",

        "Precision",

        "Recall",

        "F1 Score (%)",

        "Time (seconds)",

        "Name Answer",

        "Name Correct",

        "User Connections",

        "Experiment Completed",

        "Survey Completed"

    ];


    const rows = [];


    participants.forEach(participant => {

        const phases = [

            {

                name: "Immediate",

                results:
                    participant.immediateResults || []

            },

            {

                name: "Delayed",

                results:
                    participant.delayedResults || []

            }

        ];


        phases.forEach(phase => {

            phase.results.forEach((result, index) => {

                rows.push([

                    participant.experimentID,

                    participant.participantID,

                    participant.condition,

                    participant.dataset,

                    participant.familiarityRating,

                    phase.name,

                    result.taskNumber ?? index + 1,

                    result.constellationID,

                    result.westernName,

                    result.chineseName,

                    result.correct,

                    result.incorrect,

                    result.missed,

                    result.precision,

                    result.recall,

                    result.score,

                    result.timeSeconds,

                    result.nameAnswer,

                    result.nameCorrect,

                    result.userConnections,

                    participant.completed === true,

                    participant.surveyCompleted === true

                ]);

            });

        });

    });


    if (rows.length === 0) {

        showMessage("No constellation results to export.");

        return;

    }


    downloadFile(

        createCSV(headers, rows),

        "GroupB_DetailedResults_" +
        getTimestamp() + ".csv",

        "text/csv;charset=utf-8;"

    );

}


/* Export Full JSON Backup */

function exportBackup() {

    if (!loadParticipants()) {

        return;

    }


    if (participants.length === 0) {

        showMessage("No participant data to export.");

        return;

    }


    const backup = {

        project: "Group B - Visual Information Engineering",

        exportedAt: new Date().toISOString(),

        groupBQuestionnaires: rawQuestionnaires,

        groupBResults: rawResults

    };


    downloadFile(

        JSON.stringify(backup, null, 2),

        "GroupB_FullBackup_" +
        getTimestamp() + ".json",

        "application/json;charset=utf-8;"

    );

}


/* ==========================================
   RESET TEST DATA
========================================== */

function resetTestData() {

    const confirmed = window.confirm(

        "Are you sure you want to delete all " +

        "participant data?\n\n" +

        "This includes questionnaire responses, " +

        "experiment results and final survey answers.\n\n" +

        "This action cannot be undone."

    );


    if (!confirmed) {

        return;

    }


    const verification = window.prompt(

        "Type DELETE to confirm the reset."

    );


    if (verification !== "DELETE") {

        showMessage("Reset cancelled.");

        return;

    }


    try {

        /* Remove Experiment Results */

        localStorage.removeItem(
            "groupBResults"
        );


        /* Remove Initial Questionnaire Responses */

        localStorage.removeItem(
            "groupBQuestionnaires"
        );


        /* Remove Current Experiment Identifier */

        localStorage.removeItem(
            "currentExperimentID"
        );


        /* Remove Active Participant */

        sessionStorage.removeItem(
            "activeParticipant"
        );


        /* Reset Dashboard Variables */

        participants = [];

        rawResults = [];

        rawQuestionnaires = [];


        /* Refresh Dashboard */

        if (!loadParticipants()) {

            throw new Error(
                "Unable to refresh the dashboard."
            );

        }


        showMessage(

            "All participant data has been deleted. " +

            "The experiment is ready for a fresh start."

        );


        alert(

            "Reset successful. " +

            "The experiment data is now empty."

        );


    } catch (error) {

        console.error(error);

        showMessage(

            "Unable to complete the reset: " +

            error.message,

            true

        );

    }

}


/* Button Events */

summaryButton.addEventListener(

    "click",

    exportSummary

);


detailsButton.addEventListener(

    "click",

    exportDetails

);


backupButton.addEventListener(

    "click",

    exportBackup

);


refreshButton.addEventListener(

    "click",

    loadParticipants

);


resetButton.addEventListener(

    "click",

    resetTestData

);


/* Refresh When Returning to Dashboard */

window.addEventListener(

    "pageshow",

    loadParticipants

);


window.addEventListener("storage", event => {

    if (

        event.key === "groupBResults" ||

        event.key === "groupBQuestionnaires" ||

        event.key === null

    ) {

        loadParticipants();

    }

});


/* Initialize Dashboard */

loadParticipants();
