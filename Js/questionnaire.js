
/* ==========================================
   GROUP B — PRE-EXPERIMENT QUESTIONNAIRE
========================================== */

"use strict";

const REGISTRATION_KEY = "groupBRegistrations";

const QUESTIONNAIRE_VERSION = 5;
const ALLOCATION_VERSION = 2;

const form = document.getElementById("questionnaire-form");

const submitButton = document.getElementById(
    "submit-questionnaire"
);

const errorMessage = document.getElementById(
    "questionnaire-error"
);


/* ==========================================
   1. EXPERIMENTAL GROUPS
========================================== */

const GROUPS = [

    { condition: "WR", dataset: "6A" },

    { condition: "WR", dataset: "6B" },

    { condition: "NR", dataset: "6A" },

    { condition: "NR", dataset: "6B" }

];


/* ==========================================
   2. FAMILIARITY QUESTIONS
========================================== */

const familiarityQuestions = [

    {
        id: "generalFamiliarity",
        text: "Constellations in general"
    },

    {
        id: "westernFamiliarity",
        text: "Western constellations"
    },

    {
        id: "chineseFamiliarity",
        text: "Traditional Chinese constellations"
    }

];

const familiarityLabels = [

    "Not at all familiar",

    "Slightly familiar",

    "Moderately familiar",

    "Very familiar",

    "Extremely familiar"

];

const familiarityAnswers = {

    generalFamiliarity: null,

    westernFamiliarity: null,

    chineseFamiliarity: null

};


/* ==========================================
   3. GENERATE STAR RATINGS
========================================== */

function renderFamiliarityQuestions() {

    const container = document.getElementById(
        "familiarity-questions"
    );

    container.replaceChildren();

    familiarityQuestions.forEach(question => {

        const wrapper = document.createElement("div");

        wrapper.className = "rating-question";

        const heading = document.createElement("h3");

        heading.textContent = question.text;

        const rating = document.createElement("div");

        rating.className = "star-rating";

        rating.setAttribute("role", "group");

        rating.setAttribute("aria-label", question.text);

        const result = document.createElement("p");

        result.className = "rating-result";

        result.textContent = "Select your rating";

        result.setAttribute("aria-live", "polite");

        const buttons = [];

        for (let value = 1; value <= 5; value++) {

            const button = document.createElement("button");

            button.type = "button";

            button.className = "star-button";

            button.dataset.value = value;

            button.setAttribute(

                "aria-label",

                value + " — " + familiarityLabels[value - 1]

            );

            button.setAttribute("aria-pressed", "false");

            const star = document.createElement("span");

            star.className = "star";

            star.textContent = "☆";

            star.setAttribute("aria-hidden", "true");

            const number = document.createElement("span");

            number.className = "star-number";

            number.textContent = value;

            button.append(star, number);

            buttons.push(button);

            button.addEventListener("click", () => {

                familiarityAnswers[question.id] = value;

                buttons.forEach((item, index) => {

                    const filled = index < value;

                    item.classList.toggle(
                        "selected",
                        filled
                    );

                    item.querySelector(".star").textContent =

                        filled ? "★" : "☆";

                    item.setAttribute(

                        "aria-pressed",

                        String(index + 1 === value)

                    );

                });

                result.textContent =

                    value + " — " +

                    familiarityLabels[value - 1];

                errorMessage.textContent = "";

            });

            rating.appendChild(button);

        }

        const labels = document.createElement("div");

        labels.className = "rating-labels";

        ["Not familiar", "", "Extremely familiar"]

            .forEach(text => {

                const label = document.createElement("span");

                label.textContent = text;

                labels.appendChild(label);

            });

        wrapper.append(

            heading,

            rating,

            labels,

            result

        );

        container.appendChild(wrapper);

    });

}


/* ==========================================
   4. FORM UTILITIES
========================================== */

function getRadioValue(name) {

    return form.querySelector(

        `input[name="${name}"]:checked`

    )?.value ?? null;

}

function getCheckboxValues(name) {

    return Array.from(

        form.querySelectorAll(

            `input[name="${name}"]:checked`

        )

    ).map(input => input.value);

}

function getInputValue(id) {

    return document.getElementById(id).value.trim();

}

function showError(message) {

    errorMessage.textContent = message;

    errorMessage.scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

}

function setGroupVisibility(id, visible) {

    const group = document.getElementById(id);

    group.hidden = !visible;

    group.querySelectorAll(

        "input, select, textarea"

    ).forEach(input => {

        input.disabled = !visible;

        if (!visible) {

            if (

                input.type === "checkbox" ||

                input.type === "radio"

            ) {

                input.checked = false;

            } else {

                input.value = "";

            }

        }

    });

}


/* ==========================================
   5. EYESIGHT QUESTION LOGIC
========================================== */

const eyesightCheckboxes = Array.from(

    form.querySelectorAll(

        'input[name="eyesightConditions"]'

    )

);

const exclusiveEyesightOptions = [

    "None",

    "Unsure",

    "Prefer not to answer"

];

eyesightCheckboxes.forEach(checkbox => {

    checkbox.addEventListener("change", () => {

        if (checkbox.checked) {

            if (

                exclusiveEyesightOptions.includes(
                    checkbox.value
                )

            ) {

                eyesightCheckboxes.forEach(other => {

                    if (other !== checkbox) {

                        other.checked = false;

                    }

                });

            } else {

                eyesightCheckboxes.forEach(other => {

                    if (

                        exclusiveEyesightOptions.includes(
                            other.value
                        )

                    ) {

                        other.checked = false;

                    }

                });

            }

        }

        updateEyesightDetails();

    });

});

function updateEyesightDetails() {

    const selected = getCheckboxValues(
        "eyesightConditions"
    );

    setGroupVisibility(

        "eyesight-details-group",

        selected.includes("Other")

    );

}


/* ==========================================
   6. CONDITIONAL VISUAL COMFORT QUESTIONS
========================================== */

function updateComfortQuestions() {

    const discomfort = getRadioValue(
        "vrDiscomfort"
    );

    const showFollowUp = discomfort === "Yes";

    setGroupVisibility(

        "vr-symptoms-group",

        showFollowUp

    );

    setGroupVisibility(

        "vr-frequency-group",

        showFollowUp

    );

    setGroupVisibility(

        "vr-severity-group",

        showFollowUp

    );

    const frequencyInputs = form.querySelectorAll(

        'input[name="vrFrequency"]'

    );

    frequencyInputs.forEach(input => {

        input.required = showFollowUp;

    });

    const severity = document.getElementById(
        "vr-severity"
    );

    severity.required = showFollowUp;

    // Participants reporting symptoms should
    // select 1–10 or Prefer not to answer.

    const zeroOption = severity.querySelector(

        'option[value="0"]'

    );

    if (zeroOption) {

        zeroOption.disabled = showFollowUp;

    }

    if (showFollowUp && severity.value === "0") {

        severity.value = "";

    }

}

form.querySelectorAll(

    'input[name="vrDiscomfort"]'

).forEach(input => {

    input.addEventListener(

        "change",

        updateComfortQuestions

    );

});


/* ==========================================
   7. COLLECT VISUAL COMFORT RESPONSES
========================================== */

function getComfortResponses() {

    const discomfort = getRadioValue(
        "vrDiscomfort"
    );

    if (discomfort === "Yes") {

        const severity = getInputValue(
            "vr-severity"
        );

        const symptoms = getCheckboxValues(
            "vrSymptoms"
        );

        return {

            vrDiscomfort: "Yes",

            vrSymptoms:

                symptoms.length ? symptoms : null,

            vrFrequency:

                getRadioValue("vrFrequency"),

            vrSeverity:

                severity === "NA" || severity === ""

                    ? null

                    : Number(severity),

            vrSeverityStatus:

                severity === "NA"

                    ? "Prefer not to answer"

                    : severity === ""

                        ? "Not reported"

                        : "Reported"

        };

    }

    if (discomfort === "No") {

        return {

            vrDiscomfort: "No",

            vrSymptoms: [],

            vrFrequency: "Never",

            vrSeverity: 0,

            vrSeverityStatus: "No discomfort"

        };

    }

    return {

        vrDiscomfort: discomfort,

        vrSymptoms: null,

        vrFrequency: null,

        vrSeverity: null,

        vrSeverityStatus: discomfort

    };

}


/* ==========================================
   8. READ EXISTING REGISTRATIONS
========================================== */

function getRegistrations() {

    const raw = localStorage.getItem(
        REGISTRATION_KEY
    );

    if (!raw) return [];

    const registrations = JSON.parse(raw);

    if (!Array.isArray(registrations)) {

        throw new Error(

            "Invalid registration storage."

        );

    }

    const participantIDs = new Set();

    const experimentIDs = new Set();

    for (const participant of registrations) {

        if (

            !participant ||

            typeof participant.participantID !== "string" ||

            typeof participant.experimentID !== "string" ||

            !participant.experimentID ||

            !/^P[0-9]{3}$/.test(
                participant.participantID
            )

        ) {

            throw new Error(

                "An existing participant record is invalid."

            );

        }

        if (

            participantIDs.has(
                participant.participantID
            ) ||

            experimentIDs.has(
                participant.experimentID
            )

        ) {

            throw new Error(

                "Duplicate participant records detected."

            );

        }

        if (

            participant.allocationVersion !==
            ALLOCATION_VERSION ||

            participant.allocationStatus !== "assigned" ||

            !GROUPS.some(group =>

                group.condition === participant.condition &&

                group.dataset === participant.dataset

            )

        ) {

            throw new Error(

                "An incompatible experimental allocation " +

                "was detected. Contact the researcher."

            );

        }

        participantIDs.add(
            participant.participantID
        );

        experimentIDs.add(
            participant.experimentID
        );

    }

    return registrations;

}


/* ==========================================
   9. RANDOM NUMBER GENERATION
========================================== */

function randomIndex(length) {

    if (!Number.isInteger(length) || length < 1) {

        throw new Error("Invalid random selection.");

    }

    const range = 4294967296;

    const limit = range - range % length;

    const buffer = new Uint32Array(1);

    let value;

    do {

        crypto.getRandomValues(buffer);

        value = buffer[0];

    } while (value >= limit);

    return value % length;

}

function createExperimentID() {

    if (typeof crypto.randomUUID === "function") {

        return crypto.randomUUID();

    }

    const values = new Uint32Array(4);

    crypto.getRandomValues(values);

    return Array.from(values)

        .map(value =>

            value.toString(16).padStart(8, "0")

        )

        .join("-");

}


/* ==========================================
   10. BALANCED RANDOMIZATION
========================================== */

function allocateParticipant(registrations) {

    const groupCounts = GROUPS.map(group => ({

        ...group,

        count: registrations.filter(participant =>

            participant.condition === group.condition &&

            participant.dataset === group.dataset

        ).length

    }));

    const minimumCount = Math.min(

        ...groupCounts.map(group => group.count)

    );

    const eligibleGroups = groupCounts.filter(

        group => group.count === minimumCount

    );

    const selectedGroup = eligibleGroups[

        randomIndex(eligibleGroups.length)

    ];

    const sequence = registrations.reduce(

        (maximum, participant) => {

            const previous = participant.allocationSequence;

            return Number.isInteger(previous)

                ? Math.max(maximum, previous)

                : maximum;

        },

        registrations.length

    ) + 1;

    return {

        condition: selectedGroup.condition,

        dataset: selectedGroup.dataset,

        allocationStatus: "assigned",

        allocationMethod: "Balanced block randomization",

        allocationVersion: ALLOCATION_VERSION,

        allocationSequence: sequence,

        allocationBlock: Math.floor((sequence - 1) / 4) + 1,

        allocationEligibleGroups: eligibleGroups.map(

            group => group.condition + "-" + group.dataset

        ),

        allocatedAt: new Date().toISOString()

    };

}


/* ==========================================
   11. VALIDATE QUESTIONNAIRE
========================================== */

function validateAnswers() {

    const participantID = getInputValue(

        "participant-id"

    ).toUpperCase();

    if (!/^P[0-9]{3}$/.test(participantID)) {

        throw new Error(

            "Enter a valid participant ID, such as P001."

        );

    }

    const age = Number(getInputValue("age"));

    if (

        !Number.isInteger(age) ||

        age < 18 ||

        age > 120

    ) {

        throw new Error(

            "Please enter a valid age between 18 and 120."

        );

    }

    if (!getInputValue("major")) {

        throw new Error(

            "Please enter your field of study."

        );

    }

    const requiredRadioQuestions = [

        "gender",

        "visionQuality",

        "visionCorrection",

        "recognitionExperience",

        "patternExperience",

        "vrExperience",

        "vrDiscomfort"

    ];

    for (const name of requiredRadioQuestions) {

        if (!getRadioValue(name)) {

            throw new Error(

                "Please answer all required questions."

            );

        }

    }

    if (!getInputValue("year")) {

        throw new Error(

            "Please select your academic year."

        );

    }

    for (const question of familiarityQuestions) {

        const answer = familiarityAnswers[question.id];

        if (

            !Number.isInteger(answer) ||

            answer < 1 ||

            answer > 5

        ) {

            throw new Error(

                "Please complete all three familiarity ratings."

            );

        }

    }

    const discomfort = getRadioValue("vrDiscomfort");

    if (discomfort === "Yes") {

        const frequency = getRadioValue("vrFrequency");

        const severity = getInputValue("vr-severity");

        if (!frequency) {

            throw new Error(

                "Please select your symptom frequency."

            );

        }

        if (

            severity !== "NA" &&

            !/^(?:[1-9]|10)$/.test(severity)

        ) {

            throw new Error(

                "Please select a symptom severity rating."

            );

        }

    }

    if (

        getRadioValue("vrExperience") !== "Never" &&

        discomfort === "No previous experience"

    ) {

        throw new Error(

            "Please check your previous VR experience " +

            "and visual comfort answers."

        );

    }

    if (!document.getElementById("consent").checked) {

        throw new Error(

            "Participation agreement is required."

        );

    }

}


/* ==========================================
   12. CREATE PARTICIPANT RECORD
========================================== */

function createParticipant(registrations) {

    const eyesightConditions = getCheckboxValues(

        "eyesightConditions"

    );

    const allocation = allocateParticipant(

        registrations

    );

    return {

        participantID:

            getInputValue("participant-id").toUpperCase(),

        experimentID:

            createExperimentID(),

        age:

            Number(getInputValue("age")),

        gender:

            getRadioValue("gender"),

        major:

            getInputValue("major"),

        year:

            getInputValue("year"),


        /* Visual characteristics */

        visionQuality:

            getRadioValue("visionQuality"),

        visionCorrection:

            getRadioValue("visionCorrection"),

        eyesightConditions:

            eyesightConditions.length

                ? eyesightConditions

                : null,

        eyesightDetails:

            eyesightConditions.includes("Other")

                ? getInputValue("eyesight-details")

                : "",


        /* Constellation familiarity */

        generalFamiliarity:

            familiarityAnswers.generalFamiliarity,

        westernFamiliarity:

            familiarityAnswers.westernFamiliarity,

        chineseFamiliarity:

            familiarityAnswers.chineseFamiliarity,


        /* Previous experience */

        recognitionExperience:

            getRadioValue("recognitionExperience"),

        patternExperience:

            getRadioValue("patternExperience"),

        vrExperience:

            getRadioValue("vrExperience"),


        /* Visual comfort */

        ...getComfortResponses(),

        participationConcerns:

            getInputValue("participation-concerns"),


        /* Experimental allocation */

        ...allocation,


        /* Registration metadata */

        consent: true,

        questionnaireCompleted: true,

        questionnaireCompletedAt:

            new Date().toISOString(),

        questionnaireVersion:

            QUESTIONNAIRE_VERSION,

        experimentCompleted: false,

        surveyCompleted: false

    };

}


/* ==========================================
   13. SAVE PARTICIPANT REGISTRATION
========================================== */

function saveRegistration() {

    const registrations = getRegistrations();

    const participantID = getInputValue(

        "participant-id"

    ).toUpperCase();

    const alreadyRegistered = registrations.some(

        participant =>

            participant.participantID === participantID

    );

    if (alreadyRegistered) {

        throw new Error(

            "This participant ID is already registered. " +

            "Please use Participant Access instead."

        );

    }

    const participant = createParticipant(

        registrations

    );

    const updatedRegistrations = [

        ...registrations,

        participant

    ];

    localStorage.setItem(

        REGISTRATION_KEY,

        JSON.stringify(updatedRegistrations)

    );

    return participant;

}


/* ==========================================
   14. REGISTRATION COMPLETION
========================================== */

function showCompletion(participant) {

    try {

        sessionStorage.removeItem(

            "activeParticipant"

        );

    } catch (error) {

        console.warn(

            "Unable to clear previous session:",

            error

        );

    }

    form.hidden = true;

    document.getElementById(

        "completed-participant-id"

    ).textContent = participant.participantID;

    document.getElementById(

        "registration-complete"

    ).hidden = false;

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

}


/* ==========================================
   15. FORM SUBMISSION
========================================== */

let submitting = false;

form.addEventListener("submit", async event => {

    event.preventDefault();

    if (submitting) return;

    errorMessage.textContent = "";

    submitting = true;

    submitButton.disabled = true;

    submitButton.textContent = "Saving Registration...";

    try {

        validateAnswers();

        let participant;

        if (

            navigator.locks &&

            typeof navigator.locks.request === "function"

        ) {

            participant = await navigator.locks.request(

                "groupB-registration-lock",

                () => {

                    validateAnswers();

                    return saveRegistration();

                }

            );

        } else {

            participant = saveRegistration();

        }

        showCompletion(participant);

    } catch (error) {

        console.error(error);

        showError(

            error.message ||

            "Registration failed. Please contact the researcher."

        );

        submitButton.disabled = false;

        submitButton.textContent = "Complete Registration";

    } finally {

        submitting = false;

    }

});


/* ==========================================
   16. PARTICIPANT ID FORMATTING
========================================== */

document.getElementById(

    "participant-id"

).addEventListener("input", event => {

    event.target.value = event.target.value

        .toUpperCase()

        .replace(/[^A-Z0-9]/g, "")

        .slice(0, 4);

});


/* ==========================================
   17. INITIALIZE QUESTIONNAIRE
========================================== */

renderFamiliarityQuestions();

updateEyesightDetails();

updateComfortQuestions();

window.addEventListener("pageshow", () => {

    updateEyesightDetails();

    updateComfortQuestions();

});


/* ==========================================
   END OF QUESTIONNAIRE CONTROLLER
========================================== */
