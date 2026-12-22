
/* ==========================================
   GROUP B — PARTICIPANT ACCESS
   Session Management and Live Countdown
========================================== */

"use strict";

const REGISTRATION_KEY = "groupBRegistrations";
const RESULTS_KEY = "groupBResults";
const SESSION_KEY = "activeParticipant";

const RETENTION_DURATION = 24 * 60 * 60 * 1000;


/* ==========================================
   1. HTML ELEMENTS
========================================== */

const loginSection = document.getElementById("login-section");
const loginForm = document.getElementById("login-form");
const participantInput = document.getElementById("participant-id");
const loginError = document.getElementById("login-error");
const loginButton = document.getElementById("login-button");

const statusSection = document.getElementById("status-section");
const statusTitle = document.getElementById("status-title");
const statusDescription = document.getElementById("status-description");

const statusParticipantID = document.getElementById("status-participant-id");
const statusStage = document.getElementById("status-stage");

const sessionProgress = document.getElementById("session-progress");

const sessionInformation = document.getElementById("session-information");
const sessionInformationText = document.getElementById("session-information-text");

const sessionActionMessage = document.getElementById("session-action-message");
const statusError = document.getElementById("status-error");

const continueButton = document.getElementById("continue-button");
const changeParticipantButton = document.getElementById("change-participant-button");


/* Countdown elements */

const countdownSection = document.getElementById("countdown-section");

const countdownHours = document.getElementById("countdown-hours");
const countdownMinutes = document.getElementById("countdown-minutes");
const countdownSeconds = document.getElementById("countdown-seconds");

const countdownProgressBar = document.getElementById("countdown-progress-bar");

const nextSessionDate = document.getElementById("next-session-date");


/* ==========================================
   2. APPLICATION STATE
========================================== */

let activeParticipant = null;
let activeRecord = null;
let currentStage = null;

let countdownInterval = null;
let redirecting = false;


/* ==========================================
   3. STORAGE UTILITIES
========================================== */

function readStorageArray(key) {

    const stored = localStorage.getItem(key);

    if (!stored) return [];

    let parsed;

    try {

        parsed = JSON.parse(stored);

    } catch (error) {

        throw new Error(
            "The saved experiment data could not be read."
        );

    }

    if (!Array.isArray(parsed)) {

        throw new Error(
            "Invalid experiment storage format."
        );

    }

    return parsed;

}


function getRegistrations() {

    return readStorageArray(REGISTRATION_KEY);

}


function getResults() {

    return readStorageArray(RESULTS_KEY);

}


/* ==========================================
   4. PARTICIPANT IDENTIFICATION
========================================== */

function findParticipant(participantID) {

    const registrations = getRegistrations();

    const matches = registrations.filter(
        participant =>

            participant &&
            participant.participantID === participantID
    );

    if (matches.length === 0) {

        throw new Error(
            "Participant ID not found. " +
            "Please check your ID or complete the questionnaire."
        );

    }

    if (matches.length > 1) {

        throw new Error(
            "Duplicate participant records were found. " +
            "Please contact the researcher."
        );

    }

    const participant = matches[0];

    if (
        !participant.questionnaireCompleted ||
        !participant.experimentID ||
        participant.allocationStatus !== "assigned"
    ) {

        throw new Error(
            "Your participant registration is incomplete."
        );

    }

    if (
        !["WR", "NR"].includes(participant.condition) ||
        !["6A", "6B"].includes(participant.dataset)
    ) {

        throw new Error(
            "Your experimental allocation is invalid. " +
            "Please contact the researcher."
        );

    }

    return participant;

}


/* ==========================================
   5. FIND SAVED EXPERIMENT RECORD
========================================== */

function findExperimentRecord(participant) {

    const results = getResults();

    const matches = results.filter(
        record =>

            record &&
            (
                record.experimentID === participant.experimentID ||
                record.participantID === participant.participantID
            )
    );

    if (matches.length === 0) {

        return null;

    }

    if (matches.length > 1) {

        throw new Error(
            "Multiple experiment records were found. " +
            "Please contact the researcher."
        );

    }

    const record = matches[0];

    if (
        record.experimentID !== participant.experimentID ||
        record.participantID !== participant.participantID ||
        record.condition !== participant.condition ||
        record.dataset !== participant.dataset
    ) {

        throw new Error(
            "Your registration and experiment records do not match."
        );

    }

    if (record.recordVersion !== 3) {

        throw new Error(
            "An incompatible experiment record was found. " +
            "Please contact the researcher."
        );

    }

    return record;

}


/* ==========================================
   6. SESSION DATE UTILITIES
========================================== */

function parseDate(value) {

    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return null;

    }

    return date;

}


/*
   The recommended Day 2 session time is exactly
   24 hours after Day 1 submission.

   This timestamp is informational only.

   Participants are not prevented from beginning
   Day 2 before the recommended time.

   The actual retention interval is recorded
   separately by the experiment controller.
*/

function getDay2RecommendedTime(day1CompletedAt) {

    const completedDate = parseDate(day1CompletedAt);

    if (!completedDate) {

        throw new Error(
            "The Day 1 completion time is invalid."
        );

    }

    return new Date(

        completedDate.getTime() +
        RETENTION_DURATION

    );

}


function hasReachedRecommendedTime(day1CompletedAt) {

    const recommendedDate = getDay2RecommendedTime(
        day1CompletedAt
    );

    return Date.now() >= recommendedDate.getTime();

}


function formatSessionDate(date) {

    return new Intl.DateTimeFormat("en-GB", {

        weekday: "long",

        day: "numeric",

        month: "long",

        year: "numeric",

        hour: "2-digit",

        minute: "2-digit",

        hourCycle: "h23"

    }).format(date);

}


/* ==========================================
   7. VALIDATE SESSION RESULTS
========================================== */

function hasValidSessionResults(results) {

    if (
        !Array.isArray(results) ||
        results.length !== 6
    ) {

        return false;

    }

    const constellationIDs = new Set();

    for (const result of results) {

        if (
            !result ||
            !result.constellationID ||
            typeof result.score !== "number" ||
            !Number.isFinite(result.score) ||
            result.score < 0 ||
            result.score > 100
        ) {

            return false;

        }

        constellationIDs.add(
            result.constellationID
        );

    }

    return constellationIDs.size === 6;

}


/* ==========================================
   8. DETERMINE PARTICIPANT STAGE
========================================== */

function determineStage(record) {

    if (!record) {

        return "day1-ready";

    }


    /* Validate completion records */

    if (
        record.day1CompletedAt &&
        (
            !parseDate(record.day1CompletedAt) ||
            !hasValidSessionResults(record.immediateResults)
        )
    ) {

        throw new Error(
            "The saved Day 1 results are incomplete or invalid."
        );

    }

    if (
        record.delayedStartedAt &&
        (
            !record.day1CompletedAt ||
            !parseDate(record.delayedStartedAt)
        )
    ) {

        throw new Error(
            "The saved Day 2 starting time is invalid."
        );

    }

    if (record.completed) {

        if (
            !record.day1CompletedAt ||
            !record.delayedStartedAt ||
            !parseDate(record.day2CompletedAt) ||
            !hasValidSessionResults(record.immediateResults) ||
            !hasValidSessionResults(record.delayedResults)
        ) {

            throw new Error(
                "The saved experiment completion record is invalid."
            );

        }

        if (record.surveyCompleted) {

            return "completed";

        }

        return "survey-pending";

    }

    if (
        record.surveyCompleted ||
        record.day2CompletedAt
    ) {

        throw new Error(
            "The saved completion status is inconsistent."
        );

    }


    /* Day 1 has not been completed */

    if (!record.day1CompletedAt) {

        if (record.day1StartedAt) {

            return "day1-in-progress";

        }

        return "day1-ready";

    }


    /* Day 2 has already started */

    if (record.delayedStartedAt) {

        return "day2-in-progress";

    }


    /*
       The waiting stage controls the countdown
       display only. It does not restrict access.
    */

    if (
        !hasReachedRecommendedTime(
            record.day1CompletedAt
        )
    ) {

        return "waiting";

    }


    /* Recommended retention interval reached */

    return "day2-ready";

}


/* ==========================================
   9. SESSION STATUS CONFIGURATION
========================================== */

const stageConfiguration = {

    "day1-ready": {

        title: "Welcome",

        description:
            "Your registration is complete. " +
            "You are ready to begin the first experimental session.",

        stage: "Day 1 Ready",

        information:
            "Please begin the reconstruction task " +
            "when instructed by the researcher.",

        button: "Begin Day 1"

    },

    "day1-in-progress": {

        title: "Welcome Back",

        description:
            "Your first experimental session has already started.",

        stage: "Day 1 In Progress",

        information:
            "Your previous progress has been saved. " +
            "You can continue from where you stopped.",

        button: "Resume Day 1"

    },

    "waiting": {

        title: "Welcome Back",

        description:
            "You have successfully completed Day 1. " +
            "Your recommended second session is approximately " +
            "24 hours after your first submission.",

        stage: "Retention Period",

        information:
            "The countdown indicates the recommended " +
            "session time. You may begin Day 2 earlier " +
            "if instructed by the researcher.",

        button: "Begin Day 2"

    },

    "day2-ready": {

        title: "Welcome Back",

        description:
            "The recommended 24-hour retention interval " +
            "has been reached.",

        stage: "Day 2 Ready",

        information:
            "Please begin the delayed reconstruction task " +
            "when instructed by the researcher.",

        button: "Begin Day 2"

    },

    "day2-in-progress": {

        title: "Welcome Back",

        description:
            "Your second experimental session has already started.",

        stage: "Day 2 In Progress",

        information:
            "Your previous progress has been saved. " +
            "You can continue from where you stopped.",

        button: "Resume Day 2"

    },

    "survey-pending": {

        title: "Almost Finished",

        description:
            "You have completed both reconstruction sessions.",

        stage: "Final Questionnaire",

        information:
            "Please complete the post-experiment survey " +
            "to finish your participation.",

        button: "Continue to Final Questionnaire"

    },

    "completed": {

        title: "Thank You",

        description:
            "You have successfully completed the entire experiment.",

        stage: "Completed",

        information:
            "Your questionnaire, reconstruction results " +
            "and final survey responses have been saved.",

        button: "Return to Home"

    }

};


/* ==========================================
   10. SESSION PROGRESS INDICATORS
========================================== */

function updateProgressStep(
    elementID,
    statusID,
    state,
    text,
    number
) {

    const element = document.getElementById(
        elementID
    );

    const status = document.getElementById(
        statusID
    );

    const indicator = element.querySelector(
        ".step-indicator"
    );

    element.classList.remove(

        "completed",
        "active",
        "waiting",
        "pending"

    );

    element.classList.add(state);

    status.textContent = text;

    indicator.textContent =
        state === "completed" ? "✓" : number;

}


function updateSessionProgress(stage) {

    sessionProgress.hidden = false;

    let day1State = "pending";
    let day1Text = "Pending";

    let day2State = "pending";
    let day2Text = "Pending";

    let surveyState = "pending";
    let surveyText = "Pending";


    switch (stage) {

        case "day1-ready":

            day1State = "active";
            day1Text = "Available";

            break;


        case "day1-in-progress":

            day1State = "active";
            day1Text = "In Progress";

            break;


        case "waiting":

            day1State = "completed";
            day1Text = "Completed";

            day2State = "active";
            day2Text = "Available";

            break;


        case "day2-ready":

            day1State = "completed";
            day1Text = "Completed";

            day2State = "active";
            day2Text = "Available";

            break;


        case "day2-in-progress":

            day1State = "completed";
            day1Text = "Completed";

            day2State = "active";
            day2Text = "In Progress";

            break;


        case "survey-pending":

            day1State = "completed";
            day1Text = "Completed";

            day2State = "completed";
            day2Text = "Completed";

            surveyState = "active";
            surveyText = "Available";

            break;


        case "completed":

            day1State = "completed";
            day1Text = "Completed";

            day2State = "completed";
            day2Text = "Completed";

            surveyState = "completed";
            surveyText = "Completed";

            break;

    }


    updateProgressStep(

        "day1-progress",
        "day1-progress-status",
        day1State,
        day1Text,
        "1"

    );


    updateProgressStep(

        "day2-progress",
        "day2-progress-status",
        day2State,
        day2Text,
        "2"

    );


    updateProgressStep(

        "survey-progress",
        "survey-progress-status",
        surveyState,
        surveyText,
        "3"

    );

}


/* ==========================================
   11. COUNTDOWN UTILITIES
========================================== */

function stopCountdown() {

    if (countdownInterval !== null) {

        clearInterval(countdownInterval);

        countdownInterval = null;

    }

}


function formatCountdownNumber(number) {

    return String(number).padStart(2, "0");

}


function calculateCountdown(recommendedDate) {

    const remainingMilliseconds = Math.max(

        0,

        recommendedDate.getTime() - Date.now()

    );

    const totalSeconds = Math.ceil(

        remainingMilliseconds / 1000

    );

    const hours = Math.floor(

        totalSeconds / 3600

    );

    const minutes = Math.floor(

        (totalSeconds % 3600) / 60

    );

    const seconds = totalSeconds % 60;

    return {

        remainingMilliseconds,

        hours,

        minutes,

        seconds

    };

}


/* ==========================================
   12. LIVE COUNTDOWN
========================================== */

function updateCountdown() {

    if (
        !activeParticipant ||
        !activeRecord ||
        currentStage !== "waiting"
    ) {

        stopCountdown();

        return;

    }

    const completedDate = parseDate(
        activeRecord.day1CompletedAt
    );

    const recommendedDate = getDay2RecommendedTime(
        activeRecord.day1CompletedAt
    );

    const remaining = calculateCountdown(
        recommendedDate
    );


    countdownHours.textContent =
        formatCountdownNumber(remaining.hours);

    countdownMinutes.textContent =
        formatCountdownNumber(remaining.minutes);

    countdownSeconds.textContent =
        formatCountdownNumber(remaining.seconds);


    /* Calculate elapsed retention-period progress */

    const totalDuration =

        recommendedDate.getTime() -
        completedDate.getTime();

    const elapsedDuration =

        Date.now() -
        completedDate.getTime();

    const progress = totalDuration > 0

        ? Math.max(

            0,

            Math.min(

                100,

                (elapsedDuration / totalDuration) * 100

            )

        )

        : 100;


    countdownProgressBar.style.width =
        progress + "%";


    /*
       Day 2 remains accessible throughout
       the entire countdown.
    */

    continueButton.disabled = false;

    continueButton.textContent = "Begin Day 2";

    continueButton.classList.remove("waiting");

    continueButton.classList.add("ready");


    /*
       Update the displayed stage when the
       recommended retention interval is reached.
    */

    if (remaining.remainingMilliseconds === 0) {

        stopCountdown();

        refreshParticipantStatus();

    }

}


function startCountdown() {

    stopCountdown();

    if (
        !activeRecord ||
        !activeRecord.day1CompletedAt
    ) {

        return;

    }

    const recommendedDate = getDay2RecommendedTime(
        activeRecord.day1CompletedAt
    );

    nextSessionDate.textContent =
        formatSessionDate(recommendedDate);

    countdownSection.hidden = false;

    updateCountdown();

    if (currentStage === "waiting") {

        countdownInterval = setInterval(

            updateCountdown,

            1000

        );

    }

}


/* ==========================================
   13. DISPLAY SESSION STATUS
========================================== */

function displayStatus() {

    stopCountdown();

    const configuration =
        stageConfiguration[currentStage];

    if (!configuration) {

        throw new Error(
            "Unknown participant session stage."
        );

    }


    loginSection.hidden = true;

    statusSection.hidden = false;

    statusTitle.textContent =
        configuration.title;

    statusDescription.textContent =
        configuration.description;

    statusParticipantID.textContent =
        activeParticipant.participantID;

    statusStage.textContent =
        configuration.stage;


    sessionInformation.hidden = false;

    sessionInformationText.textContent =
        configuration.information;


    statusError.textContent = "";

    sessionActionMessage.hidden = true;

    sessionActionMessage.textContent = "";


    continueButton.textContent =
        configuration.button;

    continueButton.disabled = false;

    continueButton.classList.remove(

        "waiting",

        "ready"

    );


    countdownSection.hidden = true;


    updateSessionProgress(currentStage);


    /*
       The countdown is displayed during the
       retention period, but the session button
       always remains active.
    */

    continueButton.classList.add("ready");

    if (currentStage === "waiting") {

        startCountdown();

    }

}


/* ==========================================
   14. REFRESH PARTICIPANT STATUS
========================================== */

function refreshParticipantStatus() {

    if (!activeParticipant) {

        return false;

    }

    try {

        const participant = findParticipant(
            activeParticipant.participantID
        );

        if (
            participant.experimentID !==
            activeParticipant.experimentID
        ) {

            throw new Error(
                "This participant registration has changed. " +
                "Please log in again."
            );

        }

        const record = findExperimentRecord(
            participant
        );

        const stage = determineStage(record);

        const previousStage = currentStage;

        activeParticipant = participant;

        activeRecord = record;

        currentStage = stage;


        if (
            previousStage !== currentStage ||
            statusSection.hidden ||
            continueButton.disabled
        ) {

            displayStatus();

        }

        return true;

    } catch (error) {

        stopCountdown();

        countdownSection.hidden = true;

        statusError.textContent = error.message;

        continueButton.disabled = true;

        sessionStorage.removeItem(SESSION_KEY);

        return false;

    }

}


/* ==========================================
   15. LOGIN SUBMISSION
========================================== */

loginForm.addEventListener("submit", event => {

    event.preventDefault();

    loginError.textContent = "";

    const participantID = participantInput.value

        .trim()

        .toUpperCase();

    participantInput.value = participantID;


    if (!/^P[0-9]{3}$/.test(participantID)) {

        loginError.textContent =
            "Please enter a valid participant ID, such as P001.";

        return;

    }


    loginButton.disabled = true;

    loginButton.textContent = "Checking...";


    try {

        sessionStorage.removeItem(SESSION_KEY);

        const participant = findParticipant(
            participantID
        );

        const record = findExperimentRecord(
            participant
        );

        const stage = determineStage(record);


        activeParticipant = participant;

        activeRecord = record;

        currentStage = stage;


        displayStatus();


        window.scrollTo({

            top: 0,

            behavior: "smooth"

        });


    } catch (error) {

        activeParticipant = null;

        activeRecord = null;

        currentStage = null;

        stopCountdown();

        loginSection.hidden = false;

        statusSection.hidden = true;

        loginError.textContent = error.message;


    } finally {

        loginButton.disabled = false;

        loginButton.textContent = "Continue";

    }

});


/* ==========================================
   16. SAVE ACTIVE PARTICIPANT SESSION
========================================== */

function saveActiveSession(stage) {

    if (!activeParticipant) {

        throw new Error(
            "No active participant was found."
        );

    }

    const session = {

        participantID:
            activeParticipant.participantID,

        experimentID:
            activeParticipant.experimentID,

        condition:
            activeParticipant.condition,

        dataset:
            activeParticipant.dataset,

        generalFamiliarity:
            activeParticipant.generalFamiliarity,

        westernFamiliarity:
            activeParticipant.westernFamiliarity,

        chineseFamiliarity:
            activeParticipant.chineseFamiliarity,

        questionnaireCompleted: true,

        stage: stage

    };


    sessionStorage.setItem(

        SESSION_KEY,

        JSON.stringify(session)

    );

}


/* ==========================================
   17. EXPERIMENT REDIRECTION
========================================== */

function openExperiment() {

    /*
       The waiting stage is a visual countdown
       state only.

       When the participant chooses Begin Day 2,
       save the session as day2-ready regardless
       of the remaining countdown time.
    */

    const experimentStage =

        currentStage === "waiting"

            ? "day2-ready"

            : currentStage;


    saveActiveSession(experimentStage);

    redirecting = true;

    stopCountdown();


    if (activeParticipant.condition === "WR") {

        window.location.href = "with-reference.html";

    } else if (activeParticipant.condition === "NR") {

        window.location.href = "no-reference.html";

    } else {

        redirecting = false;

        throw new Error(
            "Invalid experimental condition."
        );

    }

}


function openSurvey() {

    saveActiveSession("survey-pending");

    redirecting = true;

    stopCountdown();

    window.location.href = "survey.html";

}


/* ==========================================
   18. ACTIVE SESSION BUTTON
========================================== */

continueButton.addEventListener("click", () => {

    if (redirecting || !activeParticipant) {

        return;

    }

    statusError.textContent = "";


    /*
       Recheck the stored data before allowing
       access to an experimental session.

       This validates participant records only.
       The countdown does not restrict access.
    */

    if (!refreshParticipantStatus()) {

        return;

    }


    try {

        switch (currentStage) {

            case "waiting":

            case "day1-ready":

            case "day1-in-progress":

            case "day2-ready":

            case "day2-in-progress":

                openExperiment();

                break;


            case "survey-pending":

                openSurvey();

                break;


            case "completed":

                sessionStorage.removeItem(
                    SESSION_KEY
                );

                redirecting = true;

                window.location.href = "index.html";

                break;


            default:

                throw new Error(
                    "Unknown experimental stage."
                );

        }


    } catch (error) {

        redirecting = false;

        statusError.textContent = error.message;

        if (currentStage === "waiting") {

            startCountdown();

        }

    }

});


/* ==========================================
   19. CHANGE PARTICIPANT
========================================== */

function resetLogin() {

    stopCountdown();

    sessionStorage.removeItem(SESSION_KEY);

    activeParticipant = null;

    activeRecord = null;

    currentStage = null;

    redirecting = false;


    loginForm.reset();

    loginError.textContent = "";

    statusError.textContent = "";

    sessionActionMessage.hidden = true;

    sessionActionMessage.textContent = "";


    countdownSection.hidden = true;

    sessionProgress.hidden = true;

    statusSection.hidden = true;

    loginSection.hidden = false;

    continueButton.disabled = false;


    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

}


changeParticipantButton.addEventListener(

    "click",

    resetLogin

);


/* ==========================================
   20. HANDLE STORAGE CHANGES
========================================== */

/*
   If a researcher deletes a participant or
   modifies the experiment storage in another
   tab, the participant access page revalidates
   the current registration.
*/

window.addEventListener("storage", event => {

    if (
        event.key === REGISTRATION_KEY ||
        event.key === RESULTS_KEY ||
        event.key === null
    ) {

        if (activeParticipant) {

            refreshParticipantStatus();

        }

    }

});


/* ==========================================
   21. HANDLE BACKGROUND AND SLEEP MODE
========================================== */

/*
   The countdown is calculated from the actual
   current time rather than subtracting one
   second on each interval.

   This allows it to recover correctly after
   the iPad has been locked or the app has
   been placed in the background.
*/

document.addEventListener(

    "visibilitychange",

    () => {

        if (document.hidden) {

            stopCountdown();

            return;

        }

        if (!activeParticipant) {

            return;

        }

        if (!refreshParticipantStatus()) {

            return;

        }

        if (currentStage === "waiting") {

            startCountdown();

        }

    }

);


/* ==========================================
   22. PAGE RESTORATION
========================================== */

window.addEventListener("pageshow", event => {

    redirecting = false;

    if (event.persisted) {

        resetLogin();

    }

});


window.addEventListener("pagehide", () => {

    stopCountdown();

});


/* ==========================================
   23. INITIALIZE APPLICATION
========================================== */

function initializeLogin() {

    try {

        sessionStorage.removeItem(SESSION_KEY);

        loginSection.hidden = false;

        statusSection.hidden = true;

        countdownSection.hidden = true;

        sessionProgress.hidden = true;

        sessionActionMessage.hidden = true;

        loginButton.disabled = false;

        continueButton.disabled = false;

    } catch (error) {

        loginError.textContent =

            "Participant storage is unavailable. " +

            "Please contact the researcher.";

        loginButton.disabled = true;

    }

}


initializeLogin();


/* ==========================================
   END OF PARTICIPANT ACCESS CONTROLLER
========================================== */
