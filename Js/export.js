
/* ==========================================
   GROUP B — RESEARCHER DASHBOARD
   Data Management, Analysis and Export
========================================== */

"use strict";

const REGISTRATION_KEY = "groupBRegistrations";
const RESULTS_KEY = "groupBResults";
const LEGACY_KEY = "groupBQuestionnaires";

const STORAGE_KEYS = [
    REGISTRATION_KEY,
    RESULTS_KEY,
    LEGACY_KEY
];

const $ = id => document.getElementById(id);

let participants = [];
let selectedParticipants = new Set();
let pendingDeletion = [];
let visibleParticipants = [];
let storageValid = false;
let downloadURL = null;


/* ==========================================
   1. GENERAL UTILITIES
========================================== */

function setText(id, value) {

    const element = $(id);

    if (element) {
        element.textContent = value ?? "—";
    }

}

function round(value, digits = 2) {

    return Number.isFinite(value)
        ? Number(value.toFixed(digits))
        : null;

}

function numeric(value) {

    return typeof value === "number" &&
        Number.isFinite(value);

}

function mean(values) {

    const valid = values.filter(numeric);

    return valid.length
        ? valid.reduce((a, b) => a + b, 0) /
        valid.length
        : null;

}

function standardDeviation(values) {

    const valid = values.filter(numeric);

    if (valid.length < 2) return null;

    const average = mean(valid);

    return Math.sqrt(

        valid.reduce(
            (sum, value) =>
                sum + Math.pow(value - average, 2),
            0
        ) / (valid.length - 1)

    );

}

function median(values) {

    const valid = values.filter(numeric)
        .sort((a, b) => a - b);

    if (!valid.length) return null;

    const middle = Math.floor(valid.length / 2);

    return valid.length % 2

        ? valid[middle]

        : (valid[middle - 1] + valid[middle]) / 2;

}

function validDate(value) {

    return Boolean(value) &&
        Number.isFinite(new Date(value).getTime());

}

function formatNumber(value, suffix = "") {

    return numeric(value)
        ? value.toFixed(2) + suffix
        : "—";

}

function timestamp() {

    return new Date().toISOString()
        .replace(/[:.]/g, "-");

}

function showMessage(text, error = false) {

    setText("export-message", text);

    $("export-message").classList.toggle(
        "error",
        error
    );

}

function showDeletionMessage(text, error = false) {

    setText("deletion-message", text);

    $("deletion-message").classList.toggle(
        "error",
        error
    );

}


/* ==========================================
   2. READ LOCAL STORAGE
========================================== */

function readStorage(key) {

    const raw = localStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {

        throw new Error(
            "Invalid storage format: " + key
        );

    }

    return parsed;

}

function readAllStorage() {

    return Object.fromEntries(

        STORAGE_KEYS.map(key => [
            key,
            readStorage(key)
        ])

    );

}

function validateRecords(records, key) {

    const experimentIDs = new Set();

    const participantIDs = new Set();

    for (const record of records) {

        if (
            !record ||
            typeof record.experimentID !== "string" ||
            !record.experimentID ||
            typeof record.participantID !== "string" ||
            !record.participantID
        ) {

            throw new Error(
                "Invalid record in " + key
            );

        }

        if (
            experimentIDs.has(record.experimentID) ||
            participantIDs.has(record.participantID)
        ) {

            throw new Error(
                "Duplicate participant record in " + key
            );

        }

        experimentIDs.add(record.experimentID);

        participantIDs.add(record.participantID);

    }

}


/* ==========================================
   3. MERGE PARTICIPANT RECORDS
========================================== */

function mergeRecords(storage) {

    const records = new Map();

    const identities = new Map();

    for (const key of STORAGE_KEYS) {

        validateRecords(storage[key], key);

    }

    function merge(record, registrationFound) {

        const existing = records.get(
            record.experimentID
        );

        const previousExperimentID = identities.get(
            record.participantID
        );

        if (
            previousExperimentID &&
            previousExperimentID !== record.experimentID
        ) {

            throw new Error(

                "Conflicting experiment IDs for " +
                record.participantID

            );

        }

        if (existing) {

            for (const field of [
                "participantID",
                "condition",
                "dataset"
            ]) {

                if (
                    existing[field] != null &&
                    record[field] != null &&
                    existing[field] !== record[field]
                ) {

                    throw new Error(

                        "Conflicting " + field +
                        " for " + record.participantID

                    );

                }

            }

        }

        records.set(record.experimentID, {

            ...existing,

            ...record,

            registrationFound:

                registrationFound ||
                existing?.registrationFound === true

        });

        identities.set(

            record.participantID,

            record.experimentID

        );

    }

    storage[LEGACY_KEY].forEach(
        record => merge(record, false)
    );

    storage[REGISTRATION_KEY].forEach(
        record => merge(record, true)
    );

    storage[RESULTS_KEY].forEach(
        record => merge(record, false)
    );

    return Array.from(records.values())

        .sort((a, b) =>

            a.participantID.localeCompare(
                b.participantID
            )

        );

}


/* ==========================================
   4. VALIDATE SESSION RESULTS
========================================== */

function validSession(results, completedAt) {

    if (
        !validDate(completedAt) ||
        !Array.isArray(results) ||
        results.length !== 6
    ) {

        return false;

    }

    const ids = new Set();

    for (const result of results) {

        if (
            !result ||
            !result.constellationID ||
            !numeric(result.score) ||
            result.score < 0 ||
            result.score > 100
        ) {

            return false;

        }

        ids.add(result.constellationID);

    }

    return ids.size === 6;

}

function day1Complete(participant) {

    return validSession(

        participant.immediateResults,

        participant.day1CompletedAt

    );

}

function day2Complete(participant) {

    return participant.completed === true &&

        day1Complete(participant) &&

        validDate(participant.delayedStartedAt) &&

        validSession(

            participant.delayedResults,

            participant.day2CompletedAt

        );

}

function fullyComplete(participant) {

    return day2Complete(participant) &&

        participant.surveyCompleted === true;

}

function validAllocation(participant) {

    return participant.registrationFound === true &&

        participant.allocationVersion === 2 &&

        participant.allocationStatus === "assigned" &&

        ["WR", "NR"].includes(participant.condition) &&

        ["6A", "6B"].includes(participant.dataset);

}

function analysisEligible(participant) {

    return validAllocation(participant) &&

        participant.recordVersion === 3 &&

        day2Complete(participant);

}


/* ==========================================
   5. PARTICIPANT STATUS
========================================== */

function getStatus(participant) {

    if (fullyComplete(participant)) {

        return {
            key: "complete",
            label: "Completed",
            css: "status-complete"
        };

    }

    if (day2Complete(participant)) {

        return {
            key: "survey",
            label: "Survey Pending",
            css: "status-pending"
        };

    }

    if (
        participant.completed ||
        (
            participant.day1CompletedAt &&
            !day1Complete(participant)
        )
    ) {

        return {
            key: "invalid",
            label: "Invalid Record",
            css: "status-error"
        };

    }

    if (day1Complete(participant)) {

        if (participant.delayedStartedAt) {

            return {
                key: "day2",
                label: "Day 2 In Progress",
                css: "status-active"
            };

        }
        const recommendedDate = new Date(
            new Date(participant.day1CompletedAt).getTime()
            + 24 * 60 * 60 * 1000
        );
        if (Date.now() >= recommendedDate.getTime()) {
            return {
                key: "waiting",
                label: "Retention Period — Day 2 Available",
                css: "status-active"
            };

        }

        return {
            key: "waiting",
            label: "Waiting Period",
            css: "status-waiting"
        };

    }

    if (participant.day1StartedAt) {

        return {
            key: "day1",
            label: "Day 1 In Progress",
            css: "status-active"
        };

    }

    return {
        key: "registered",
        label: "Registered",
        css: "status-pending"
    };

}


/* ==========================================
   6. PERFORMANCE MEASUREMENTS
========================================== */

function sessionMean(participant, phase, field) {

    const complete = phase === "immediate"

        ? day1Complete(participant)

        : day2Complete(participant);

    if (!complete) return null;

    const results = phase === "immediate"

        ? participant.immediateResults

        : participant.delayedResults;

    const values = results.map(
        result => result[field]
    );

    if (!values.every(numeric)) return null;

    return mean(values);

}

function nameRecall(participant, phase) {

    const complete = phase === "immediate"

        ? day1Complete(participant)

        : day2Complete(participant);

    if (!complete) return null;

    const results = phase === "immediate"

        ? participant.immediateResults

        : participant.delayedResults;

    if (
        !results.every(
            result => typeof result.nameCorrect === "boolean"
        )
    ) {

        return null;

    }

    return results.filter(
        result => result.nameCorrect
    ).length / results.length * 100;

}

function retentionHours(participant) {

    if (
        !validDate(participant.day1CompletedAt) ||
        !validDate(participant.delayedStartedAt)
    ) {

        return null;

    }

    const hours = (

        new Date(participant.delayedStartedAt).getTime() -

        new Date(participant.day1CompletedAt).getTime()

    ) / 3600000;

    return hours >= 0 ? hours : null;

}

function getPerformance(participant) {

    const immediate = sessionMean(

        participant,

        "immediate",

        "score"

    );

    const delayed = sessionMean(

        participant,

        "delayed",

        "score"

    );

    return {

        immediateF1: immediate,

        delayedF1: delayed,

        scoreChange:

            numeric(immediate) && numeric(delayed)

                ? delayed - immediate

                : null,

        immediateTime: sessionMean(

            participant,

            "immediate",

            "timeSeconds"

        ),

        delayedTime: sessionMean(

            participant,

            "delayed",

            "timeSeconds"

        ),

        immediateRevisits: sessionMean(

            participant,

            "immediate",

            "revisitCount"

        ),

        delayedRevisits: sessionMean(

            participant,

            "delayed",

            "revisitCount"

        ),

        immediateNameRecall:

            nameRecall(participant, "immediate"),

        delayedNameRecall:

            nameRecall(participant, "delayed"),

        retentionHours:

            retentionHours(participant)

    };

}


/* ==========================================
   7. DASHBOARD OVERVIEW
========================================== */

function updateOverview() {

    const registered = participants.filter(
        participant => participant.registrationFound
    );

    setText(
        "total-participants",
        registered.length
    );

    setText(
        "day1-completed",
        participants.filter(day1Complete).length
    );

    setText(
        "day2-completed",
        participants.filter(day2Complete).length
    );

    setText(
        "completed-participants",
        participants.filter(fullyComplete).length
    );

}


/* ==========================================
   8. EXPERIMENTAL ALLOCATION
========================================== */

function updateAllocation() {

    const allocated = participants.filter(
        validAllocation
    );

    const counts = [];

    for (const condition of ["WR", "NR"]) {

        const conditionParticipants = allocated.filter(

            participant =>
                participant.condition === condition

        );

        setText(

            condition.toLowerCase() + "-count",

            conditionParticipants.length

        );

        for (const dataset of ["6A", "6B"]) {

            const group = conditionParticipants.filter(

                participant =>
                    participant.dataset === dataset

            );

            const prefix =

                condition.toLowerCase() +

                "-" +

                dataset.toLowerCase();

            counts.push(group.length);

            setText(prefix + "-count", group.length);

            setText(

                prefix + "-completed",

                group.filter(fullyComplete).length

            );

            $(prefix + "-bar").style.width =

                Math.min(
                    group.length / 5 * 100,
                    100
                ) + "%";

        }

    }

    const difference =

        Math.max(...counts) -

        Math.min(...counts);

    const balanced = difference <= 1;

    const element = $("allocation-status");

    element.classList.toggle("balanced", balanced);

    element.classList.toggle("warning", !balanced);

    element.textContent = allocated.length === 0

        ? "No experimental allocations yet."

        : balanced

            ? "Allocation is balanced across the four groups."

            : "Allocation imbalance detected. Future registrations should prioritize underrepresented groups.";

}


/* ==========================================
   9. PARTICIPANT FILTERS
========================================== */

function getFilteredParticipants() {

    const search = $("participant-search").value

        .trim()

        .toUpperCase();

    const condition = $("condition-filter").value;

    const dataset = $("dataset-filter").value;

    const status = $("status-filter").value;

    return participants.filter(participant => {

        return (

            participant.participantID
                .toUpperCase()
                .includes(search) &&

            (
                condition === "all" ||
                participant.condition === condition
            ) &&

            (
                dataset === "all" ||
                participant.dataset === dataset
            ) &&

            (
                status === "all" ||
                getStatus(participant).key === status
            )

        );

    });

}


/* ==========================================
   10. PARTICIPANT SELECTION
========================================== */

function updateSelectionControls() {

    const availableIDs = new Set(

        participants.map(
            participant => participant.experimentID
        )

    );

    selectedParticipants = new Set(

        [...selectedParticipants].filter(

            id => availableIDs.has(id)

        )

    );

    setText(

        "selected-count",

        selectedParticipants.size

    );

    $("delete-selected").disabled =

        !storageValid ||

        selectedParticipants.size === 0;

    $("clear-selection").disabled =

        selectedParticipants.size === 0;

    const selectedVisible = visibleParticipants.filter(

        participant => selectedParticipants.has(
            participant.experimentID
        )

    ).length;

    const selectAll = $("select-all-participants");

    selectAll.disabled =

        !storageValid ||

        visibleParticipants.length === 0;

    selectAll.checked =

        visibleParticipants.length > 0 &&

        selectedVisible === visibleParticipants.length;

    selectAll.indeterminate =

        selectedVisible > 0 &&

        selectedVisible < visibleParticipants.length;

}


/* ==========================================
   11. RENDER PARTICIPANT TABLE
========================================== */

function renderParticipantTable() {

    const body = $("participant-records");

    body.replaceChildren();

    visibleParticipants = getFilteredParticipants();

    if (!visibleParticipants.length) {

        const row = body.insertRow();

        const cell = row.insertCell();

        cell.colSpan = 10;

        cell.textContent =

            "No matching participant records.";

    }

    for (const participant of visibleParticipants) {

        const row = body.insertRow();

        const status = getStatus(participant);

        const performance = getPerformance(participant);

        const selectionCell = row.insertCell();

        selectionCell.className = "selection-column";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.className = "participant-checkbox";

        checkbox.checked = selectedParticipants.has(

            participant.experimentID

        );

        checkbox.disabled = !storageValid;

        checkbox.setAttribute(

            "aria-label",

            "Select " + participant.participantID

        );

        row.classList.toggle(

            "selected-row",

            checkbox.checked

        );

        checkbox.addEventListener("change", () => {

            if (checkbox.checked) {

                selectedParticipants.add(
                    participant.experimentID
                );

            } else {

                selectedParticipants.delete(
                    participant.experimentID
                );

            }

            row.classList.toggle(

                "selected-row",

                checkbox.checked

            );

            updateSelectionControls();

        });

        selectionCell.appendChild(checkbox);

        const familiarity = [

            participant.generalFamiliarity ?? "—",

            participant.westernFamiliarity ?? "—",

            participant.chineseFamiliarity ?? "—"

        ].join(" / ");

        const values = [

            participant.participantID,

            participant.age,

            participant.condition,

            participant.dataset,

            familiarity,

            formatNumber(
                performance.immediateF1,
                "%"
            ),

            formatNumber(
                performance.delayedF1,
                "%"
            ),

            formatNumber(
                performance.retentionHours,
                " h"
            ),

            status.label

        ];

        values.forEach((value, index) => {

            const cell = row.insertCell();

            cell.textContent = value ?? "—";

            if (index === values.length - 1) {

                cell.className = status.css;

            }

        });

    }

    setText(

        "participant-table-count",

        visibleParticipants.length +

        " of " +

        participants.length +

        " participant records displayed."

    );

    updateSelectionControls();

}


/* ==========================================
   12. STATISTICAL ANALYSIS
========================================== */

const METRICS = [

    ["immediateF1", "Day 1 F1 (%)"],

    ["delayedF1", "Day 2 F1 (%)"],

    ["scoreChange", "Score change (percentage points)"],

    ["immediateTime", "Day 1 mean time (seconds)"],

    ["delayedTime", "Day 2 mean time (seconds)"],

    ["immediateRevisits", "Day 1 mean revisits"],

    ["delayedRevisits", "Day 2 mean revisits"],

    ["immediateNameRecall", "Day 1 name recall (%)"],

    ["delayedNameRecall", "Day 2 name recall (%)"],

    ["retentionHours", "Retention interval (hours)"]

];

function getGroupValues(condition, metric, dataset = "all") {

    return participants

        .filter(analysisEligible)

        .filter(participant =>

            participant.condition === condition &&

            (
                dataset === "all" ||
                participant.dataset === dataset
            )

        )

        .map(participant =>

            getPerformance(participant)[metric]

        )

        .filter(numeric);

}

function describe(values) {

    return {

        n: values.length,

        mean: mean(values),

        sd: standardDeviation(values),

        median: median(values),

        min: values.length ? Math.min(...values) : null,

        max: values.length ? Math.max(...values) : null

    };

}

function hedgesG(wr, nr) {

    if (wr.length < 2 || nr.length < 2) {

        return null;

    }

    const df = wr.length + nr.length - 2;

    const wrSD = standardDeviation(wr);

    const nrSD = standardDeviation(nr);

    const pooledSD = Math.sqrt(

        (

            (wr.length - 1) * wrSD ** 2 +

            (nr.length - 1) * nrSD ** 2

        ) / df

    );

    if (pooledSD === 0) return null;

    const correction = 1 - 3 / (4 * df - 1);

    return correction *

        (mean(wr) - mean(nr)) / pooledSD;

}


/* ==========================================
   13. PERFORMANCE DASHBOARD
========================================== */

function updateComparisonBar(prefix, value) {

    setText(

        prefix + "-value",

        formatNumber(value, "%")

    );

    $(prefix + "-bar").style.width =

        numeric(value)

            ? Math.max(0, Math.min(value, 100)) + "%"

            : "0%";

}

function updateAnalysis() {

    for (const condition of ["WR", "NR"]) {

        const prefix = condition.toLowerCase();

        const average = metric =>

            mean(getGroupValues(condition, metric));

        updateComparisonBar(

            "immediate-" + prefix,

            average("immediateF1")

        );

        updateComparisonBar(

            "delayed-" + prefix,

            average("delayedF1")

        );

        setText(

            prefix + "-score-change",

            formatNumber(average("scoreChange"), " pp")

        );

        setText(

            prefix + "-immediate-time",

            formatNumber(average("immediateTime"))

        );

        setText(

            prefix + "-delayed-time",

            formatNumber(average("delayedTime"))

        );

        setText(

            prefix + "-immediate-revisits",

            formatNumber(average("immediateRevisits"))

        );

        setText(

            prefix + "-delayed-revisits",

            formatNumber(average("delayedRevisits"))

        );

    }

    const body = $("group-statistics");

    body.replaceChildren();

    for (const [metric, label] of METRICS) {

        const row = body.insertRow();

        row.insertCell().textContent = label;

        for (const condition of ["WR", "NR"]) {

            const stats = describe(

                getGroupValues(condition, metric)

            );

            row.insertCell().textContent =

                stats.n

                    ? formatNumber(stats.mean) +

                    " ± " +

                    formatNumber(stats.sd) +

                    " (n=" + stats.n + ")"

                    : "—";

        }

    }

}


/* ==========================================
   14. LOAD AND REFRESH DASHBOARD
========================================== */

function updateExportButtons() {

    const ids = [

        "export-workbook",

        "export-participants",

        "export-details",

        "export-summary",

        "export-survey",

        "export-analysis",

        "export-dictionary"

    ];

    ids.forEach(id => {

        $(id).disabled =

            !storageValid ||

            participants.length === 0;

    });

    // Raw backup remains available even if
    // malformed data prevents normal exports.

    $("export-backup").disabled = false;

}

function loadParticipants() {

    try {

        participants = mergeRecords(

            readAllStorage()

        );

        storageValid = true;

        updateOverview();

        updateAllocation();

        renderParticipantTable();

        updateAnalysis();

        updateExportButtons();

        return true;

    } catch (error) {

        console.error(error);

        storageValid = false;

        participants = [];

        selectedParticipants.clear();

        updateOverview();

        updateAllocation();

        renderParticipantTable();

        updateAnalysis();

        updateExportButtons();

        showMessage(

            "Unable to read participant data: " +

            error.message +

            ". Download a JSON backup before making changes.",

            true

        );

        return false;

    }

}


/* ==========================================
   15. SELECTIVE DELETION
========================================== */

function openDeletionDialog() {

    if (!loadParticipants()) return;

    pendingDeletion = participants

        .filter(participant =>

            selectedParticipants.has(
                participant.experimentID
            )

        )

        .map(participant => ({

            experimentID: participant.experimentID,

            participantID: participant.participantID

        }));

    if (!pendingDeletion.length) return;

    setText(

        "delete-participant-count",

        pendingDeletion.length

    );

    const list = $("delete-participant-list");

    list.replaceChildren();

    pendingDeletion.forEach(participant => {

        const tag = document.createElement("span");

        tag.className = "delete-participant-tag";

        tag.textContent = participant.participantID;

        list.appendChild(tag);

    });

    $("delete-confirmation-input").value = "";

    $("confirm-deletion").disabled = true;

    setText("delete-confirmation-error", "");

    $("delete-confirmation").showModal();

}

function closeDeletionDialog() {

    $("delete-confirmation").close();

    pendingDeletion = [];

    $("delete-confirmation-input").value = "";

    $("confirm-deletion").disabled = true;

}


/* ==========================================
   16. SAFE STORAGE UPDATE
========================================== */

function replaceStorageRecords(updatedStorage) {

    const previous = {};

    const changed = [];

    for (const key of STORAGE_KEYS) {

        previous[key] = localStorage.getItem(key);

    }

    try {

        for (const key of STORAGE_KEYS) {

            const updated = JSON.stringify(

                updatedStorage[key]

            );

            if (previous[key] !== updated) {

                localStorage.setItem(key, updated);

                changed.push(key);

            }

        }

    } catch (error) {

        let rollbackFailed = false;

        for (const key of changed.reverse()) {

            try {

                if (previous[key] === null) {

                    localStorage.removeItem(key);

                } else {

                    localStorage.setItem(

                        key,

                        previous[key]

                    );

                }

            } catch (rollbackError) {

                rollbackFailed = true;

                console.error(rollbackError);

            }

        }

        if (rollbackFailed) {

            throw new Error(

                "Storage update and recovery failed. " +

                "Stop the experiment and inspect your backup."

            );

        }

        throw error;

    }

}


/* ==========================================
   17. PERMANENTLY DELETE SELECTED RECORDS
========================================== */

function deleteSelectedParticipants() {

    if (

        $("delete-confirmation-input").value !== "DELETE" ||

        pendingDeletion.length === 0

    ) {

        return;

    }

    $("confirm-deletion").disabled = true;

    try {

        // Read the latest storage before deleting.

        const storage = readAllStorage();

        const currentRecords = mergeRecords(storage);

        const selectedIDs = new Set(

            pendingDeletion.map(
                participant => participant.experimentID
            )

        );

        for (const target of pendingDeletion) {

            const current = currentRecords.find(

                participant =>

                    participant.experimentID ===
                    target.experimentID &&

                    participant.participantID ===
                    target.participantID

            );

            if (!current) {

                throw new Error(

                    "A selected record has changed. " +

                    "Cancel and select the records again."

                );

            }

        }

        const updatedStorage = {};

        for (const key of STORAGE_KEYS) {

            updatedStorage[key] = storage[key].filter(

                record =>

                    !selectedIDs.has(record.experimentID)

            );

        }

        // Validate the remaining records.

        mergeRecords(updatedStorage);

        // Save only after all validation succeeds.

        replaceStorageRecords(updatedStorage);

        const count = pendingDeletion.length;

        // Remove the active session only if
        // it belongs to a deleted participant.

        try {

            const activeSession = JSON.parse(

                sessionStorage.getItem(
                    "activeParticipant"
                ) || "null"

            );

            if (

                activeSession &&

                selectedIDs.has(
                    activeSession.experimentID
                )

            ) {

                sessionStorage.removeItem(
                    "activeParticipant"
                );

            }

            const currentID = localStorage.getItem(

                "currentExperimentID"

            );

            if (selectedIDs.has(currentID)) {

                localStorage.removeItem(

                    "currentExperimentID"

                );

            }

        } catch (error) {

            console.warn(

                "Unable to clear obsolete session:",

                error

            );

        }

        selectedParticipants.clear();

        closeDeletionDialog();

        clearExportFallback();

        if (loadParticipants()) {

            showDeletionMessage(

                count +

                " participant record(s) permanently deleted. " +

                "All remaining participant records are unchanged."

            );

        } else {

            showDeletionMessage(

                "Records were deleted, but the dashboard " +

                "could not be refreshed.",

                true

            );

        }

    } catch (error) {

        setText(

            "delete-confirmation-error",

            error.message

        );

        $("confirm-deletion").disabled = false;

    }

}


/* ==========================================
   18. EXPORT COLUMN DEFINITIONS
========================================== */

const PARTICIPANT_FIELDS = [

    ["experimentID", "Experiment ID"],

    ["participantID", "Participant ID"],

    ["age", "Age"],

    ["gender", "Gender"],

    ["major", "Major"],

    ["year", "Academic Year"],

    ["visionQuality", "Vision Quality"],

    ["visionCorrection", "Vision Correction"],

    ["visualCondition", "Visual Condition"],

    ["colorDifficulty", "Color Difficulty"],

    ["eyesightConditions", "Eyesight Conditions"],

    ["eyesightDetails", "Eyesight Details"],

    ["generalFamiliarity", "General Familiarity (1–5)"],

    ["westernFamiliarity", "Western Familiarity (1–5)"],

    ["chineseFamiliarity", "Chinese Familiarity (1–5)"],

    ["astronomyExperience", "Astronomy Experience"],

    ["recognitionExperience", "Recognition Experience"],

    ["patternExperience", "Pattern Experience"],

    ["vrExperience", "VR Experience"],

    ["vrDiscomfort", "Previous VR Discomfort"],

    ["vrSymptoms", "Previous VR Symptoms"],

    ["vrSeverity", "VR Discomfort Severity (0–10)"],

    ["vrSeverityStatus", "VR Severity Status"],

    ["participationConcerns", "Participation Concerns"],

    ["condition", "Experimental Condition"],

    ["dataset", "Dataset"],

    ["allocationMethod", "Allocation Method"],

    ["allocationStatus", "Allocation Status"],

    ["allocationVersion", "Allocation Version"],

    ["allocationSequence", "Allocation Sequence"],

    ["allocationBlock", "Allocation Block"],

    ["allocationEligibleGroups", "Eligible Allocation Groups"],

    ["allocatedAt", "Allocation Timestamp"],

    ["consent", "Consent Provided"],

    ["questionnaireVersion", "Questionnaire Version"],

    ["questionnaireCompleted", "Questionnaire Completed"],

    ["questionnaireCompletedAt", "Registration Timestamp"]

];

function exportValue(value) {

    if (value === null || value === undefined) {

        return "";

    }

    if (typeof value === "object") {

        return JSON.stringify(value);

    }

    return value;

}


/* ==========================================
   19. PARTICIPANT INFORMATION SHEET
========================================== */

function participantSheet() {

    return {

        name: "Participants",

        headers: [

            ...PARTICIPANT_FIELDS.map(
                field => field[1]
            ),

            "Registration Found",

            "Current Status",

            "Day 1 Completed",

            "Day 2 Completed",

            "Final Survey Completed",

            "Analysis Eligible"

        ],

        rows: participants.map(participant => [

            ...PARTICIPANT_FIELDS.map(

                field => exportValue(
                    participant[field[0]]
                )

            ),

            participant.registrationFound,

            getStatus(participant).label,

            day1Complete(participant),

            day2Complete(participant),

            participant.surveyCompleted === true,

            analysisEligible(participant)

        ])

    };

}


/* ==========================================
   20. INDIVIDUAL TASK RESULTS SHEET
========================================== */

function taskSheet() {

    const headers = [

        "Experiment ID",

        "Participant ID",

        "Condition",

        "Dataset",

        "Phase",

        "Task Number",

        "Constellation ID",

        "Western Name",

        "Chinese Name",

        "Reference Shown",

        "Correct Connections (TP)",

        "Incorrect Connections (FP)",

        "Missed Connections (FN)",

        "Precision",

        "Recall",

        "F1 Score (%)",

        "Active Time (seconds)",

        "Visit Count",

        "Revisit Count",

        "Name Answer",

        "Name Correct",

        "User Connections",

        "First Visited At",

        "Last Visited At",

        "Analysis Eligible"

    ];

    const rows = [];

    for (const participant of participants) {

        const sessions = [

            [
                "Immediate",
                participant.immediateResults
            ],

            [
                "Delayed",
                participant.delayedResults
            ]

        ];

        for (const [phase, results] of sessions) {

            if (!Array.isArray(results)) continue;

            results.forEach((result, index) => {

                if (!result) return;

                rows.push([

                    participant.experimentID,

                    participant.participantID,

                    participant.condition,

                    participant.dataset,

                    phase,

                    result.taskNumber ?? index + 1,

                    result.constellationID,

                    result.westernName,

                    result.chineseName,

                    result.referenceShown,

                    result.correct,

                    result.incorrect,

                    result.missed,

                    result.precision,

                    result.recall,

                    result.score,

                    result.timeSeconds,

                    result.visitCount,

                    result.revisitCount,

                    result.nameAnswer,

                    result.nameCorrect,

                    exportValue(result.userConnections),

                    result.firstVisitedAt,

                    result.lastVisitedAt,

                    analysisEligible(participant)

                ]);

            });

        }

    }

    return {

        name: "Task Results",

        headers,

        rows

    };

}


/* ==========================================
   21. PARTICIPANT PERFORMANCE SHEET
========================================== */

function performanceSheet() {

    return {

        name: "Performance",

        headers: [

            "Experiment ID",

            "Participant ID",

            "Condition",

            "Dataset",

            ...METRICS.map(metric => metric[1]),

            "Day 1 Total Active Time (s)",

            "Day 2 Total Active Time (s)",

            "Day 1 Started At",

            "Day 1 Completed At",

            "Day 2 Started At",

            "Day 2 Completed At",

            "Retention Interval (seconds)",

            "Experiment Completed",

            "Survey Completed",

            "Analysis Eligible",

            "Record Last Saved At"

        ],

        rows: participants.map(participant => {

            const performance = getPerformance(
                participant
            );

            return [

                participant.experimentID,

                participant.participantID,

                participant.condition,

                participant.dataset,

                ...METRICS.map(

                    metric => round(
                        performance[metric[0]]
                    )

                ),

                participant.immediateTotalTimeSeconds,

                participant.delayedTotalTimeSeconds,

                participant.day1StartedAt,

                participant.day1CompletedAt,

                participant.delayedStartedAt,

                participant.day2CompletedAt,

                round(

                    numeric(performance.retentionHours)

                        ? performance.retentionHours * 3600

                        : null

                ),

                day2Complete(participant),

                participant.surveyCompleted === true,

                analysisEligible(participant),

                participant.savedAt

            ];

        })

    };

}


/* ==========================================
   22. FINAL SURVEY SHEET
========================================== */

function surveySheet() {

    const questions = new Map();

    for (const participant of participants) {

        const answers = Array.isArray(

            participant.surveyAnswers

        ) ? participant.surveyAnswers : [];

        for (const answer of answers) {

            const key = JSON.stringify([

                answer.questionID,

                answer.questionText

            ]);

            questions.set(key, {

                id: answer.questionID,

                text: answer.questionText

            });

        }

    }

    const questionList = [...questions.values()];

    return {

        name: "Survey",

        headers: [

            "Experiment ID",

            "Participant ID",

            "Condition",

            "Dataset",

            ...questionList.map(

                question =>

                    question.id + " — " + question.text

            ),

            "Additional Comments",

            "Survey Version",

            "Survey Started At",

            "Survey Completed",

            "Survey Completed At"

        ],

        rows: participants.map(participant => {

            const answers = Array.isArray(

                participant.surveyAnswers

            ) ? participant.surveyAnswers : [];

            return [

                participant.experimentID,

                participant.participantID,

                participant.condition,

                participant.dataset,

                ...questionList.map(question => {

                    const answer = answers.find(

                        item =>

                            item.questionID === question.id &&

                            item.questionText === question.text

                    );

                    return answer?.answer ?? "";

                }),

                participant.additionalComments,

                participant.surveyVersion,

                participant.surveyStartedAt,

                participant.surveyCompleted === true,

                participant.surveyCompletedAt

            ];

        })

    };

}


/* ==========================================
   23. GROUP ANALYSIS SHEET
========================================== */

function analysisSheet() {

    const rows = [];

    for (const dataset of ["all", "6A", "6B"]) {

        for (const [metric, label] of METRICS) {

            const wr = getGroupValues(

                "WR", metric, dataset

            );

            const nr = getGroupValues(

                "NR", metric, dataset

            );

            const wrStats = describe(wr);

            const nrStats = describe(nr);

            rows.push([

                dataset === "all" ? "All" : dataset,

                label,

                wrStats.n,

                round(wrStats.mean),

                round(wrStats.sd),

                round(wrStats.median),

                round(wrStats.min),

                round(wrStats.max),

                nrStats.n,

                round(nrStats.mean),

                round(nrStats.sd),

                round(nrStats.median),

                round(nrStats.min),

                round(nrStats.max),

                numeric(wrStats.mean) &&
                    numeric(nrStats.mean)

                    ? round(
                        wrStats.mean - nrStats.mean
                    )

                    : null,

                round(hedgesG(wr, nr), 4)

            ]);

        }

    }

    return {

        name: "Group Analysis",

        headers: [

            "Dataset",

            "Measurement",

            "WR N",

            "WR Mean",

            "WR SD",

            "WR Median",

            "WR Minimum",

            "WR Maximum",

            "NR N",

            "NR Mean",

            "NR SD",

            "NR Median",

            "NR Minimum",

            "NR Maximum",

            "Mean Difference (WR − NR)",

            "Hedges g (WR − NR)"

        ],

        rows

    };

}


/* ==========================================
   24. DATA DICTIONARY
========================================== */

function dictionarySheet() {

    const rows = [

        [
            "Experiment ID",
            "Identifier",
            "Unique experiment record identifier."
        ],

        [
            "Participant ID",
            "Identifier",
            "Researcher-assigned participant code."
        ],

        [
            "Age",
            "Years",
            "Participant-reported age."
        ],

        [
            "Gender",
            "Categorical",
            "Participant-reported gender."
        ],

        [
            "Eyesight Conditions",
            "Multiple selection",
            "Self-reported visual conditions; JSON array."
        ],

        [
            "VR Symptoms",
            "Multiple selection",
            "Previously experienced VR symptoms; JSON array."
        ],

        [
            "VR Discomfort Severity",
            "0–10",
            "Previous VR discomfort severity. Blank if not applicable or unreported."
        ],

        [
            "VR Severity Status",
            "Categorical",
            "Explains whether severity was reported, absent or unavailable."
        ],

        [
            "General Familiarity",
            "Ordinal 1–5",
            "Self-reported general constellation familiarity."
        ],

        [
            "Western Familiarity",
            "Ordinal 1–5",
            "Self-reported Western constellation familiarity."
        ],

        [
            "Chinese Familiarity",
            "Ordinal 1–5",
            "Self-reported Chinese constellation familiarity."
        ],

        [
            "Condition",
            "WR / NR",
            "With Reference or Without Reference."
        ],

        [
            "Dataset",
            "6A / 6B",
            "Assigned set of six constellations."
        ],

        [
            "Allocation Method",
            "Categorical",
            "Random selection among the least populated allocation groups."
        ],

        [
            "Allocation Eligible Groups",
            "JSON array",
            "Groups eligible for random selection at registration."
        ],

        [
            "Reference Shown",
            "Boolean",
            "Whether Western reference lines were displayed."
        ],

        [
            "Correct Connections (TP)",
            "Count",
            "Submitted connections matching target connections."
        ],

        [
            "Incorrect Connections (FP)",
            "Count",
            "Submitted connections absent from the target."
        ],

        [
            "Missed Connections (FN)",
            "Count",
            "Target connections not submitted."
        ],

        [
            "Precision",
            "Ratio",
            "Correct / (Correct + Incorrect)."
        ],

        [
            "Recall",
            "Ratio",
            "Correct / (Correct + Missed)."
        ],

        [
            "F1 Score",
            "Percentage 0–100",
            "100 × 2TP / (2TP + FP + FN)."
        ],

        [
            "Day 1 F1",
            "Percentage",
            "Mean F1 score across six immediate reconstruction tasks."
        ],

        [
            "Day 2 F1",
            "Percentage",
            "Mean F1 score across six delayed reconstruction tasks."
        ],

        [
            "Score Change",
            "Percentage points",
            "Day 2 mean F1 minus Day 1 mean F1."
        ],

        [
            "Active Time",
            "Seconds",
            "Recorded active reconstruction time."
        ],

        [
            "Visit Count",
            "Count",
            "Number of task visits."
        ],

        [
            "Revisit Count",
            "Count",
            "Number of task visits after the initial visit."
        ],

        [
            "Name Recall",
            "Percentage",
            "Percentage of correctly recalled target constellation names."
        ],

        [
            "Retention Interval",
            "Hours / seconds",
            "Elapsed time from Day 1 completion to Day 2 start."
        ],

        [
            "Analysis Eligible",
            "Boolean",
            "Valid registration, allocation version 2, record version 3 and both completed reconstruction sessions."
        ],

        [
            "N",
            "Count",
            "Number of participants with valid values for the measurement."
        ],

        [
            "SD",
            "Numeric",
            "Sample standard deviation using n−1."
        ],

        [
            "Mean Difference",
            "Measurement units",
            "WR mean minus NR mean."
        ],

        [
            "Hedges g",
            "Standardized effect size",
            "Small-sample-adjusted standardized mean difference. Positive values indicate higher WR measurements."
        ],

        [
            "Missing Values",
            "Blank",
            "Unavailable or inapplicable values are not treated as zero."
        ],

        [
            "Analysis Interpretation",
            "Note",
            "Descriptive exploratory comparisons; not evidence of statistical significance."
        ]

    ];

    const existing = new Set(

        rows.map(row => row[0])

    );

    for (const [, label] of PARTICIPANT_FIELDS) {

        if (!existing.has(label)) {

            rows.push([

                label,

                "Registration variable",

                "Stored pre-experiment questionnaire or allocation field."

            ]);

        }

    }

    return {

        name: "Data Dictionary",

        headers: [

            "Variable",

            "Measurement / Type",

            "Definition"

        ],

        rows

    };

}


/* ==========================================
   25. CSV GENERATION
========================================== */

function escapeCSV(value) {

    const normalized = exportValue(value);

    let text = String(normalized);

    // Prevent spreadsheet formula injection.

    if (

        typeof normalized === "string" &&

        /^[\s]*[=+\-@]/.test(text)

    ) {

        text = "'" + text;

    }

    return '"' +

        text.replace(/"/g, '""') +

        '"';

}

function createCSV(sheet) {

    return "\uFEFF" + [

        sheet.headers.map(escapeCSV).join(","),

        ...sheet.rows.map(

            row => row.map(escapeCSV).join(",")

        )

    ].join("\r\n");

}


/* ==========================================
   26. EXCEL XML UTILITIES
========================================== */

function xmlEscape(value) {

    return String(value ?? "")

        .replace(

            /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,

            ""

        )

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&apos;");

}

function columnName(index) {

    let name = "";

    let number = index + 1;

    while (number > 0) {

        number--;

        name = String.fromCharCode(

            65 + number % 26

        ) + name;

        number = Math.floor(number / 26);

    }

    return name;

}

function createCell(value, rowIndex, columnIndex, header) {

    const reference =

        columnName(columnIndex) + rowIndex;

    const style = header ? ' s="1"' : "";

    if (numeric(value)) {

        return `<c r="${reference}"${style}>

            <v>${value}</v>

        </c>`;

    }

    if (typeof value === "boolean") {

        return `<c r="${reference}" t="b"${style}>

            <v>${value ? 1 : 0}</v>

        </c>`;

    }

    return `<c r="${reference}" t="inlineStr"${style}>

        <is>

            <t xml:space="preserve">${xmlEscape(

        exportValue(value)

    )}</t>

        </is>

    </c>`;

}

function createWorksheet(sheet) {

    const rows = [

        sheet.headers,

        ...sheet.rows

    ];

    const columnCount = sheet.headers.length;

    const lastCell =

        columnName(columnCount - 1) +

        rows.length;

    const columns = sheet.headers.map((header, index) => {

        const width = Math.min(

            48,

            Math.max(15, header.length + 3)

        );

        return `<col min="${index + 1}"

            max="${index + 1}"

            width="${width}"

            customWidth="1"/>`;

    }).join("");

    const sheetRows = rows.map((row, index) => {

        const rowNumber = index + 1;

        const cells = row.map((value, column) =>

            createCell(

                value,

                rowNumber,

                column,

                index === 0

            )

        ).join("");

        return `<row r="${rowNumber}">

            ${cells}

        </row>`;

    }).join("");

    return `<?xml version="1.0" encoding="UTF-8"?>

    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">

        <dimension ref="A1:${lastCell}"/>

        <sheetViews>

            <sheetView workbookViewId="0">

                <pane ySplit="1"

                    topLeftCell="A2"

                    activePane="bottomLeft"

                    state="frozen"/>

            </sheetView>

        </sheetViews>

        <sheetFormatPr defaultRowHeight="15"/>

        <cols>${columns}</cols>

        <sheetData>${sheetRows}</sheetData>

        <autoFilter ref="A1:${lastCell}"/>

    </worksheet>`;

}


/* ==========================================
   27. ZIP FILE GENERATION
   No external library required
========================================== */

const CRC_TABLE = new Uint32Array(256);

for (let i = 0; i < 256; i++) {

    let value = i;

    for (let bit = 0; bit < 8; bit++) {

        value = value & 1

            ? 0xEDB88320 ^ (value >>> 1)

            : value >>> 1;

    }

    CRC_TABLE[i] = value >>> 0;

}

function crc32(bytes) {

    let crc = 0xFFFFFFFF;

    for (const byte of bytes) {

        crc = CRC_TABLE[

            (crc ^ byte) & 0xFF

        ] ^ (crc >>> 8);

    }

    return (crc ^ 0xFFFFFFFF) >>> 0;

}

function createZIP(files) {

    const encoder = new TextEncoder();

    const localParts = [];

    const centralParts = [];

    let offset = 0;

    let centralSize = 0;

    const now = new Date();

    const dosTime =

        (now.getHours() << 11) |

        (now.getMinutes() << 5) |

        Math.floor(now.getSeconds() / 2);

    const dosDate =

        ((Math.max(1980, now.getFullYear()) - 1980) << 9) |

        ((now.getMonth() + 1) << 5) |

        now.getDate();

    for (const file of files) {

        const name = encoder.encode(file.name);

        const data = encoder.encode(file.content);

        const checksum = crc32(data);

        const local = new Uint8Array(30);

        const lv = new DataView(local.buffer);

        lv.setUint32(0, 0x04034B50, true);

        lv.setUint16(4, 20, true);

        lv.setUint16(6, 0x0800, true);

        lv.setUint16(8, 0, true);

        lv.setUint16(10, dosTime, true);

        lv.setUint16(12, dosDate, true);

        lv.setUint32(14, checksum, true);

        lv.setUint32(18, data.length, true);

        lv.setUint32(22, data.length, true);

        lv.setUint16(26, name.length, true);

        localParts.push(local, name, data);

        const central = new Uint8Array(46);

        const cv = new DataView(central.buffer);

        cv.setUint32(0, 0x02014B50, true);

        cv.setUint16(4, 20, true);

        cv.setUint16(6, 20, true);

        cv.setUint16(8, 0x0800, true);

        cv.setUint16(10, 0, true);

        cv.setUint16(12, dosTime, true);

        cv.setUint16(14, dosDate, true);

        cv.setUint32(16, checksum, true);

        cv.setUint32(20, data.length, true);

        cv.setUint32(24, data.length, true);

        cv.setUint16(28, name.length, true);

        cv.setUint32(42, offset, true);

        centralParts.push(central, name);

        offset += local.length +

            name.length +

            data.length;

        centralSize += central.length +

            name.length;

    }

    const end = new Uint8Array(22);

    const ev = new DataView(end.buffer);

    ev.setUint32(0, 0x06054B50, true);

    ev.setUint16(8, files.length, true);

    ev.setUint16(10, files.length, true);

    ev.setUint32(12, centralSize, true);

    ev.setUint32(16, offset, true);

    return new Blob(

        [...localParts, ...centralParts, end],

        {

            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        }

    );

}


/* ==========================================
   28. CREATE EXCEL WORKBOOK
========================================== */

function createWorkbook(sheets) {

    const sheetEntries = sheets.map((sheet, index) =>

        `<sheet name="${xmlEscape(sheet.name)}"

            sheetId="${index + 1}"

            r:id="rId${index + 1}"/>`

    ).join("");

    const sheetRelationships = sheets.map((sheet, index) =>

        `<Relationship Id="rId${index + 1}"

            Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"

            Target="worksheets/sheet${index + 1}.xml"/>`

    ).join("");

    const sheetOverrides = sheets.map((sheet, index) =>

        `<Override

            PartName="/xl/worksheets/sheet${index + 1}.xml"

            ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`

    ).join("");

    const files = [

        {

            name: "[Content_Types].xml",

            content: `<?xml version="1.0" encoding="UTF-8"?>

            <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">

                <Default Extension="rels"

                    ContentType="application/vnd.openxmlformats-package.relationships+xml"/>

                <Default Extension="xml"

                    ContentType="application/xml"/>

                <Override PartName="/xl/workbook.xml"

                    ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>

                <Override PartName="/xl/styles.xml"

                    ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>

                ${sheetOverrides}

            </Types>`

        },

        {

            name: "_rels/.rels",

            content: `<?xml version="1.0" encoding="UTF-8"?>

            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">

                <Relationship Id="rId1"

                    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"

                    Target="xl/workbook.xml"/>

            </Relationships>`

        },

        {

            name: "xl/workbook.xml",

            content: `<?xml version="1.0" encoding="UTF-8"?>

            <workbook

                xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"

                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">

                <bookViews>

                    <workbookView/>

                </bookViews>

                <sheets>${sheetEntries}</sheets>

            </workbook>`

        },

        {

            name: "xl/_rels/workbook.xml.rels",

            content: `<?xml version="1.0" encoding="UTF-8"?>

            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">

                ${sheetRelationships}

                <Relationship

                    Id="rId${sheets.length + 1}"

                    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"

                    Target="styles.xml"/>

            </Relationships>`

        },

        {

            name: "xl/styles.xml",

            content: `<?xml version="1.0" encoding="UTF-8"?>

            <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">

                <fonts count="2">

                    <font>

                        <sz val="11"/>

                        <name val="Calibri"/>

                    </font>

                    <font>

                        <b/>

                        <sz val="11"/>

                        <color rgb="FFFFFFFF"/>

                        <name val="Calibri"/>

                    </font>

                </fonts>

                <fills count="3">

                    <fill>

                        <patternFill patternType="none"/>

                    </fill>

                    <fill>

                        <patternFill patternType="gray125"/>

                    </fill>

                    <fill>

                        <patternFill patternType="solid">

                            <fgColor rgb="FF19212F"/>

                            <bgColor indexed="64"/>

                        </patternFill>

                    </fill>

                </fills>

                <borders count="1">

                    <border>

                        <left/><right/><top/><bottom/><diagonal/>

                    </border>

                </borders>

                <cellStyleXfs count="1">

                    <xf numFmtId="0"

                        fontId="0"

                        fillId="0"

                        borderId="0"/>

                </cellStyleXfs>

                <cellXfs count="2">

                    <xf numFmtId="0"

                        fontId="0"

                        fillId="0"

                        borderId="0"

                        xfId="0"/>

                    <xf numFmtId="0"

                        fontId="1"

                        fillId="2"

                        borderId="0"

                        xfId="0"

                        applyFont="1"

                        applyFill="1"/>

                </cellXfs>

                <cellStyles count="1">

                    <cellStyle name="Normal"

                        xfId="0"

                        builtinId="0"/>

                </cellStyles>

            </styleSheet>`

        }

    ];

    sheets.forEach((sheet, index) => {

        files.push({

            name:

                "xl/worksheets/sheet" +

                (index + 1) +

                ".xml",

            content: createWorksheet(sheet)

        });

    });

    return createZIP(files);

}


/* ==========================================
   29. DOWNLOAD AND IPAD FALLBACK
========================================== */

function clearExportFallback() {

    if (downloadURL) {

        URL.revokeObjectURL(downloadURL);

        downloadURL = null;

    }

    $("export-fallback").hidden = true;

    $("export-fallback-content").value = "";

    document.getElementById(

        "export-retry-controls"

    )?.remove();

}

function downloadFile(content, filename, mimeType) {

    clearExportFallback();

    const blob = content instanceof Blob

        ? content

        : new Blob([content], {

            type: mimeType

        });

    downloadURL = URL.createObjectURL(blob);

    const url = downloadURL;

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    // Provide an alternative if the initial
    // download does not work on the iPad.

    const fallback = $("export-fallback");

    fallback.hidden = false;

    const textarea = $("export-fallback-content");

    const copyButton = $("copy-export");

    const textExport = typeof content === "string";

    textarea.hidden = !textExport;

    copyButton.hidden = !textExport;

    textarea.value = textExport ? content : "";

    const controls = document.createElement("div");

    controls.id = "export-retry-controls";

    controls.className = "fallback-controls";

    const retry = document.createElement("a");

    retry.href = url;

    retry.download = filename;

    retry.className = "secondary-button";

    retry.textContent = "Download Again";

    controls.appendChild(retry);

    if (

        typeof File !== "undefined" &&

        typeof navigator.share === "function" &&

        typeof navigator.canShare === "function"

    ) {

        const file = new File(

            [blob],

            filename,

            { type: mimeType }

        );

        if (navigator.canShare({ files: [file] })) {

            const shareButton = document.createElement(

                "button"

            );

            shareButton.type = "button";

            shareButton.className = "secondary-button";

            shareButton.textContent = "Share / Save to Files";

            shareButton.addEventListener("click", async () => {

                try {

                    await navigator.share({

                        files: [file],

                        title: filename

                    });

                } catch (error) {

                    if (error.name !== "AbortError") {

                        showMessage(

                            "Sharing failed. Try Download Again.",

                            true

                        );

                    }

                }

            });

            controls.appendChild(shareButton);

        }

    }

    fallback.appendChild(controls);

    showMessage(

        "Export prepared: " + filename +

        ". Check Downloads or use the alternative export controls."

    );

}

/* ==========================================
   30. EXPORT AND QUESTIONNAIRE SETTINGS
   GROUP B — FINAL COUNTERBALANCED VERSION
========================================== */


/* ==========================================
   30.1 PARTICIPANT INFORMATION
   QUESTIONNAIRE VERSION 5
========================================== */

PARTICIPANT_FIELDS.splice(

    0,

    PARTICIPANT_FIELDS.length,


    /* Participant identification */

    ["experimentID", "Experiment ID"],

    ["participantID", "Participant ID"],

    ["age", "Age"],

    ["gender", "Gender"],

    ["major", "Major"],

    ["year", "Academic Year"],


    /* Vision information */

    ["visionQuality", "Vision Quality"],

    ["visionCorrection", "Vision Correction"],

    ["eyesightConditions", "Eyesight Conditions"],

    ["eyesightDetails", "Other Eyesight Conditions"],


    /* Constellation familiarity */

    ["generalFamiliarity",
        "General Familiarity (1–5)"],

    ["westernFamiliarity",
        "Western Familiarity (1–5)"],

    ["chineseFamiliarity",
        "Chinese Familiarity (1–5)"],


    /* Previous experience */

    ["recognitionExperience",
        "Constellation Recognition Experience"],

    ["patternExperience",
        "Visual Pattern Experience"],

    ["vrExperience",
        "VR Experience"],


    /* Visual comfort and symptoms */

    ["vrDiscomfort",
        "Previous Visual Discomfort"],

    ["vrSymptoms",
        "Previous Symptoms"],

    ["vrFrequency",
        "Symptom Frequency"],

    ["vrSeverity",
        "Symptom Severity (0–10)"],

    ["vrSeverityStatus",
        "Severity Response Status"],

    ["participationConcerns",
        "Participation Concerns"],


    /* Experimental allocation */

    ["condition",
        "Starting Condition"],

    ["dataset",
        "Dataset"],

    ["allocationMethod",
        "Allocation Method"],

    ["allocationStatus",
        "Allocation Status"],

    ["allocationVersion",
        "Allocation Version"],

    ["allocationSequence",
        "Allocation Sequence"],

    ["allocationBlock",
        "Allocation Block"],

    ["allocationEligibleGroups",
        "Eligible Allocation Groups"],

    ["allocatedAt",
        "Allocation Timestamp"],


    /* Consent and registration */

    ["consent",
        "Consent Provided"],

    ["questionnaireVersion",
        "Questionnaire Version"],

    ["questionnaireCompleted",
        "Questionnaire Completed"],

    ["questionnaireCompletedAt",
        "Registration Timestamp"]

);


/* ==========================================
   30.2 EXPERIMENTAL VALIDITY CHECK

   WR participants:
   Day 1 — With Reference
   Day 2 — Without Reference

   NR participants:
   Day 1 — Without Reference
   Day 2 — With Reference
========================================== */

const baseEligible = analysisEligible;


analysisEligible = p =>

    baseEligible(p) &&

    p.immediateResults.every(

        r =>

            r.referenceShown ===

            (p.condition === "WR")

    ) &&

    p.delayedResults.every(

        r =>

            r.referenceShown ===

            (p.condition === "NR")

    );


/* ==========================================
   30.3 CORRECT TASK RESULTS SHEET

   Preserve original measurements.
   Combine day and reference condition.
   Remove redundant reference Boolean.
========================================== */

const baseTasks = taskSheet;


taskSheet = function () {

    const s = baseTasks();

    const h = s.headers;


    /* Find original columns */

    const day = h.indexOf("Phase");

    const flag = h.indexOf("Reference Shown");


    /* Verify export structure */

    if (day < 0 || flag < 0) {

        throw new Error(

            "Unexpected task columns."

        );

    }


    /* Rename columns */

    h[day] = "Session";

    h[h.indexOf("Condition")] =

        "Starting Condition";


    /* Format each experimental result */

    for (const row of s.rows) {


        /* Determine experimental day */

        const when =

            row[day] === "Immediate"

                ? "Day 1"

                : row[day] === "Delayed"

                    ? "Day 2"

                    : "Unknown day";


        /* Determine actual reference condition */

        const mode =

            row[flag] === true

                ? "With Reference"

                : row[flag] === false

                    ? "Without Reference"

                    : "Unknown condition";


        /* Combine day and reference type */

        row[day] =

            when + " — " + mode;


        /* Remove independent Boolean column */

        row.splice(flag, 1);

    }


    /* Remove reference Boolean header */

    h.splice(flag, 1);


    return s;

};


/* ==========================================
   30.4 UPDATED DATA DICTIONARY
========================================== */

const baseDictionary = dictionarySheet;


dictionarySheet = function () {

    const s = baseDictionary();


    const defs = [

        [
            "Starting Condition",

            "WR / NR",

            "WR starts with reference. " +
            "NR starts without reference. " +
            "Day 2 reverses the condition."
        ],

        [
            "Session",

            "Day and reference",

            "Recorded reference visibility for each task. " +
            "Unknown means missing or invalid data."
        ],

        [
            "Analysis Eligible",

            "Boolean",

            "Valid allocation, version 3 results and " +
            "two completed sessions with the correct " +
            "reference order."
        ],

        [
            "Mean Difference",

            "Measurement units",

            "WR-first mean minus NR-first mean."
        ],

        [
            "Hedges g",

            "Standardized difference",

            "Positive values indicate higher " +
            "WR-first measurements."
        ],

        [
            "Familiarity Rating Scale",

            "1–5",

            "1 = Not at all familiar, " +
            "2 = Slightly, " +
            "3 = Moderately, " +
            "4 = Very, " +
            "5 = Extremely familiar."
        ],

        [
            "Symptom Severity (0–10)",

            "Rating",

            "0 means no discomfort. " +
            "Blank means unavailable or unreported."
        ],

        [
            "Questionnaire Version",

            "Integer",

            "Version 5 identifies the shortened " +
            "registration questionnaire."
        ],

        [
            "Questionnaire Compatibility",

            "Note",

            "Earlier fields are retained in raw backups."
        ]

    ];


    /* Remove outdated dictionary entries */

    const remove = new Set([

        "Condition",

        "Reference Shown",

        "Phase",

        "Visual Condition",

        "Color Difficulty",

        "Astronomy Experience",

        "Eyesight Details",

        "VR Symptoms",

        "VR Discomfort Severity",

        "VR Severity Status",

        "Previous VR Discomfort",

        "Previous VR Symptoms",

        "VR Discomfort Severity (0–10)",

        "Recognition Experience",

        "Pattern Experience",

        "General Familiarity",

        "Western Familiarity",

        "Chinese Familiarity",

        ...defs.map(d => d[0])

    ]);


    /* Preserve all other dictionary definitions */

    s.rows = [

        ...s.rows.filter(

            r => !remove.has(r[0])

        ),

        ...defs

    ];


    return s;

};


/* ==========================================
   30.5 FORMAT EXPORT SHEETS
========================================== */

function buildSheet(make) {

    const s = make();


    /* Update participant allocation labels */

    if (

        make === surveySheet ||

        make === performanceSheet

    ) {

        s.headers[2] = "Starting Condition";

    }


    /* Clarify statistical group comparisons */

    if (make === analysisSheet) {

        s.headers = s.headers.map(

            h => h.replace(

                /\b(WR|NR)\b/g,

                "$1-first"

            )

        );

    }


    return s;

}


/* ==========================================
   30.6 COMPLETE EXPORT COLLECTION
========================================== */

const exportsList = [

    [
        "participants",
        participantSheet,
        "Participants"
    ],

    [
        "details",
        taskSheet,
        "TaskResults"
    ],

    [
        "summary",
        performanceSheet,
        "Performance"
    ],

    [
        "survey",
        surveySheet,
        "Survey"
    ],

    [
        "analysis",
        analysisSheet,
        "GroupAnalysis"
    ],

    [
        "dictionary",
        dictionarySheet,
        "DataDictionary"
    ]

];


/* ==========================================
   31. CSV EXPORT
========================================== */

function exportCSV(make, name) {

    if (!loadParticipants()) return;


    try {

        downloadFile(

            createCSV(

                buildSheet(make)

            ),

            "GroupB_" +

            name +

            "_" +

            timestamp() +

            ".csv",

            "text/csv;charset=utf-8"

        );

    } catch (e) {

        showMessage(

            "CSV export failed: " + e.message,

            true

        );

    }

}


/* ==========================================
   32. COMPLETE EXCEL WORKBOOK EXPORT

   Sheet 1 — Participants
   Sheet 2 — Task Results
   Sheet 3 — Performance
   Sheet 4 — Survey
   Sheet 5 — Group Analysis
   Sheet 6 — Data Dictionary
========================================== */

function exportWorkbook() {

    if (!loadParticipants()) return;


    try {

        const sheets = exportsList.map(

            item => buildSheet(item[1])

        );


        downloadFile(

            createWorkbook(sheets),

            "GroupB_ResearchWorkbook_" +

            timestamp() +

            ".xlsx",

            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        );

    } catch (e) {

        showMessage(

            "Excel export failed: " + e.message,

            true

        );

    }

}


/* ==========================================
   33. FULL RAW JSON BACKUP

   Preserve complete original research data.
========================================== */

function exportBackup() {

    try {

        const rawStorage = {};

        const parsedStorage = {};

        const parseErrors = {};


        for (const key of STORAGE_KEYS) {

            rawStorage[key] =

                localStorage.getItem(key);


            try {

                parsedStorage[key] =

                    readStorage(key);

            } catch (e) {

                parseErrors[key] = e.message;

            }

        }


        const backup = {

            project:

                "Group B — Visual Information Engineering",

            backupVersion: 5,

            exportedAt:

                new Date().toISOString(),

            rawStorage,

            parsedStorage,

            parseErrors

        };


        downloadFile(

            JSON.stringify(

                backup,

                null,

                2

            ),

            "GroupB_FullBackup_" +

            timestamp() +

            ".json",

            "application/json;charset=utf-8"

        );

    } catch (e) {

        showMessage(

            "Backup failed: " + e.message,

            true

        );

    }

}


/* ==========================================
   34. RESET ALL EXPERIMENT DATA

   Requires two confirmations.
========================================== */

function resetAllData() {

    if (

        !window.confirm(

            "Permanently delete ALL registrations, " +

            "drawings, results and surveys? " +

            "Export a backup first."

        )

    ) {

        return;

    }


    if (

        window.prompt(

            "Type DELETE to confirm the complete reset."

        ) !== "DELETE"

    ) {

        showMessage("Reset cancelled.");

        return;

    }


    try {

        replaceStorageRecords({

            [REGISTRATION_KEY]: [],

            [RESULTS_KEY]: [],

            [LEGACY_KEY]: []

        });


        localStorage.removeItem(

            "currentExperimentID"

        );


        sessionStorage.removeItem(

            "activeParticipant"

        );


        selectedParticipants.clear();

        pendingDeletion = [];


        clearExportFallback();


        setText(

            "deletion-message",

            ""

        );


        loadParticipants();


        showMessage(

            "All experiment records have been deleted."

        );

    } catch (e) {

        showMessage(

            "Reset failed: " + e.message,

            true

        );

    }

}


/* ==========================================
   35. EVENT LISTENER HELPER
========================================== */

function bindControl(id, event, fn) {

    $(id).addEventListener(

        event,

        fn

    );

}


/* ==========================================
   36. PARTICIPANT SELECTION
========================================== */

bindControl(

    "select-all-participants",

    "change",

    e => {

        for (const p of visibleParticipants) {

            if (e.target.checked) {

                selectedParticipants.add(

                    p.experimentID

                );

            } else {

                selectedParticipants.delete(

                    p.experimentID

                );

            }

        }


        renderParticipantTable();

    }

);


/* Clear selected participants */

bindControl(

    "clear-selection",

    "click",

    () => {

        selectedParticipants.clear();

        renderParticipantTable();

    }

);


/* ==========================================
   37. INDIVIDUAL PARTICIPANT DELETION

   Existing deletion functions in earlier
   sections remain unchanged.
========================================== */

bindControl(

    "delete-selected",

    "click",

    openDeletionDialog

);


bindControl(

    "cancel-deletion",

    "click",

    closeDeletionDialog

);


bindControl(

    "delete-confirmation-input",

    "input",

    e => {

        $("confirm-deletion").disabled =

            e.target.value !== "DELETE";


        setText(

            "delete-confirmation-error",

            ""

        );

    }

);


bindControl(

    "confirm-deletion",

    "click",

    deleteSelectedParticipants

);


bindControl(

    "delete-confirmation",

    "close",

    () => {

        pendingDeletion = [];


        $("delete-confirmation-input").value =

            "";


        $("confirm-deletion").disabled =

            true;

    }

);


/* ==========================================
   38. PARTICIPANT SEARCH AND FILTERS
========================================== */

bindControl(

    "participant-search",

    "input",

    renderParticipantTable

);


for (const id of [

    "condition-filter",

    "dataset-filter",

    "status-filter"

]) {

    bindControl(

        id,

        "change",

        renderParticipantTable

    );

}


/* ==========================================
   39. EXPORT BUTTON EVENTS
========================================== */


/* Individual CSV exports */

for (const [

    id,

    make,

    name

] of exportsList) {

    bindControl(

        "export-" + id,

        "click",

        () => exportCSV(make, name)

    );

}


/* Complete Excel workbook */

bindControl(

    "export-workbook",

    "click",

    exportWorkbook

);


/* Complete JSON backup */

bindControl(

    "export-backup",

    "click",

    exportBackup

);


/* Complete data reset */

bindControl(

    "reset-data",

    "click",

    resetAllData

);


/* Manual dashboard refresh */

bindControl(

    "refresh-data",

    "click",

    () => {

        if (loadParticipants()) {

            showMessage(

                "Dashboard refreshed."

            );

        }

    }

);


/* ==========================================
   40. ALTERNATIVE EXPORT EVENTS

   Clipboard fallback for browsers that
   cannot download normally.
========================================== */

bindControl(

    "copy-export",

    "click",

    async () => {

        const box = $(

            "export-fallback-content"

        );


        try {

            await navigator.clipboard.writeText(

                box.value

            );


            showMessage(

                "Export data copied."

            );

        } catch {

            box.focus();

            box.select();


            showMessage(

                "Select and copy the displayed data manually."

            );

        }

    }

);


bindControl(

    "close-fallback",

    "click",

    clearExportFallback

);


/* ==========================================
   41. AUTOMATIC DASHBOARD REFRESH
========================================== */

window.addEventListener(

    "storage",

    e => {

        if (

            e.key !== null &&

            !STORAGE_KEYS.includes(e.key)

        ) {

            return;

        }


        /* Cancel outdated deletion requests */

        if ($("delete-confirmation").open) {

            closeDeletionDialog();


            showDeletionMessage(

                "Records changed. " +

                "Select participants again.",

                true

            );

        }


        loadParticipants();

    }

);


/* Refresh when returning to the page */

window.addEventListener(

    "pageshow",

    loadParticipants

);


/* Refresh when returning from another tab */

document.addEventListener(

    "visibilitychange",

    () => {

        if (!document.hidden) {

            loadParticipants();

        }

    }

);


/* Automatic refresh every 60 seconds */

setInterval(() => {

    if (

        !document.hidden &&

        !$("delete-confirmation").open

    ) {

        loadParticipants();

    }

}, 60000);


/* ==========================================
   42. CORRECT DASHBOARD LABELS
========================================== */

document.querySelectorAll(

    "h3, th, span, option, label"

).forEach(node => {

    if (node.childElementCount) {

        return;

    }


    const label = node.textContent.trim();


    /* Clarify that groups represent
       starting experimental conditions */

    if (

        [

            "WR",

            "NR",

            "With Reference",

            "Without Reference"

        ].includes(label)

    ) {

        node.textContent =

            label + " first";

    }


    if (label === "Condition") {

        node.textContent =

            "Starting Condition";

    }

});


/* ==========================================
   43. INITIALIZE RESEARCHER DASHBOARD
========================================== */

loadParticipants();


/* ==========================================
   END OF RESEARCHER DASHBOARD
========================================== */