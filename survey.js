
/* ==========================================
   GROUP B — FINAL SURVEY
========================================== */


/* Survey Questions */

const questions = [

    {
        id: "q1",
        text: "Lorem ipsum dolor sit amet, consectetur adipiscing elit."
    },

    {
        id: "q2",
        text: "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
    },

    {
        id: "q3",
        text: "Ut enim ad minim veniam, quis nostrud exercitation."
    },

    {
        id: "q4",
        text: "Duis aute irure dolor in reprehenderit in voluptate."
    },

    {
        id: "q5",
        text: "Excepteur sint occaecat cupidatat non proident."
    }

];


/* Page Elements */

const surveySection =
    document.getElementById("survey-section");

const completionSection =
    document.getElementById("survey-completion");

const surveyForm =
    document.getElementById("survey-form");

const questionsContainer =
    document.getElementById("survey-questions");

const participantDisplay =
    document.getElementById("participant-display");

const progressText =
    document.getElementById("survey-progress-text");

const progressBar =
    document.getElementById("survey-progress-bar");

const submitButton =
    document.getElementById("submit-survey");

const commentsInput =
    document.getElementById("additional-comments");

const errorMessage =
    document.getElementById("survey-error");


/* Survey Variables */

let answers = {};

let participant = null;

let experimentID = null;

let surveyReady = false;


/* Retrieve Participant Information */

function loadParticipant() {

    try {

        const activeParticipant = JSON.parse(

            sessionStorage.getItem(
                "activeParticipant"
            ) || "null"

        );

        if (
            !activeParticipant ||
            !activeParticipant.experimentID
        ) {

            throw new Error(
                "No active participant found."
            );

        }


        experimentID =
            activeParticipant.experimentID;


        const savedResults = JSON.parse(

            localStorage.getItem(
                "groupBResults"
            ) || "[]"

        );


        participant = savedResults.find(

            result =>

                result.experimentID === experimentID &&

                result.participantID ===
                activeParticipant.participantID &&

                result.condition ===
                activeParticipant.condition &&

                result.dataset ===
                activeParticipant.dataset

        );


        if (!participant) {

            throw new Error(
                "Participant results could not be found."
            );

        }


        if (!participant.completed) {

            throw new Error(
                "Please complete the experiment first."
            );

        }


        participantDisplay.textContent =
            "Participant: " + participant.participantID;


        if (participant.surveyCompleted) {

            showCompletion();

            return false;

        }

        return true;


    } catch (error) {

        console.error(error);

        errorMessage.textContent =

            error.message +

            " Please ask the researcher for assistance.";

        submitButton.disabled = true;

        return false;

    }

}


/* Generate Survey Questions */

function renderQuestions() {

    questionsContainer.innerHTML = "";


    questions.forEach((question, index) => {

        const card = document.createElement(
            "section"
        );

        card.className = "survey-card";


        const number = document.createElement(
            "p"
        );

        number.className = "question-number";

        number.textContent =
            "Question " + (index + 1);


        const heading = document.createElement(
            "h2"
        );

        heading.textContent = question.text;

        heading.id = "heading-" + question.id;


        const ratingOptions =
            document.createElement("div");

        ratingOptions.className =
            "rating-options";

        ratingOptions.setAttribute(
            "role",
            "group"
        );

        ratingOptions.setAttribute(
            "aria-labelledby",
            heading.id
        );


        /* Create Five Rating Buttons */

        for (let value = 1; value <= 5; value++) {

            const button =
                document.createElement("button");

            button.type = "button";

            button.className = "rating-option";

            button.textContent = value;

            button.dataset.value = value;

            button.setAttribute(
                "aria-label",
                value + " out of 5"
            );

            button.setAttribute(
                "aria-pressed",
                "false"
            );


            button.addEventListener("click", () => {

                if (!surveyReady) {
                    return;
                }

                selectAnswer(

                    question.id,

                    value,

                    ratingOptions

                );

            });


            ratingOptions.appendChild(button);

        }


        /* Rating Scale Labels */

        const labels =
            document.createElement("div");

        labels.className =
            "survey-rating-labels";

        labels.innerHTML =

            "<span>Strongly disagree</span>" +

            "<span>Strongly agree</span>";


        card.appendChild(number);

        card.appendChild(heading);

        card.appendChild(ratingOptions);

        card.appendChild(labels);


        questionsContainer.appendChild(card);

    });


    updateProgress();

}


/* Select an Answer */

function selectAnswer(
    questionID,
    value,
    ratingOptions
) {

    answers[questionID] = value;


    const buttons =
        ratingOptions.querySelectorAll(
            ".rating-option"
        );


    buttons.forEach(button => {

        const selected =
            Number(button.dataset.value) === value;

        button.classList.toggle(
            "selected",
            selected
        );

        button.setAttribute(
            "aria-pressed",
            String(selected)
        );

    });


    updateProgress();

}


/* Update Survey Progress */

function updateProgress() {

    const answered = questions.filter(

        question =>

            Number.isInteger(answers[question.id]) &&

            answers[question.id] >= 1 &&

            answers[question.id] <= 5

    ).length;


    const total = questions.length;

    const percentage =
        total > 0 ? answered / total * 100 : 0;


    progressText.textContent =
        answered + " / " + total;

    progressBar.style.width =
        percentage + "%";


    submitButton.disabled =

        !surveyReady ||

        total === 0 ||

        answered !== total;

}


/* Submit Survey */

surveyForm.addEventListener(
    "submit",
    event => {

        event.preventDefault();

        errorMessage.textContent = "";


        if (!surveyReady || !participant) {

            return;

        }


        const allAnswered = questions.every(

            question =>

                Number.isInteger(
                    answers[question.id]
                ) &&

                answers[question.id] >= 1 &&

                answers[question.id] <= 5

        );


        if (!allAnswered) {

            errorMessage.textContent =
                "Please answer all questions.";

            return;

        }


        submitButton.disabled = true;


        try {

            const savedResults = JSON.parse(

                localStorage.getItem(
                    "groupBResults"
                ) || "[]"

            );


            const participantIndex =
                savedResults.findIndex(

                    result =>
                        result.experimentID ===
                        experimentID

                );


            if (participantIndex === -1) {

                throw new Error(
                    "Participant record not found."
                );

            }


            const record =
                savedResults[participantIndex];


            if (!record.completed) {

                throw new Error(
                    "The experiment is incomplete."
                );

            }


            if (record.surveyCompleted) {

                participant = record;

                showCompletion();

                return;

            }


            /* Save Survey Answers */

            record.surveyAnswers = questions.map(

                question => ({

                    questionID: question.id,

                    questionText: question.text,

                    answer: answers[question.id]

                })

            );


            record.additionalComments =
                commentsInput.value.trim();


            record.surveyCompleted = true;

            record.surveyCompletedAt =
                new Date().toISOString();


            /* Update Existing Participant Record */

            savedResults[participantIndex] =
                record;


            localStorage.setItem(

                "groupBResults",

                JSON.stringify(savedResults)

            );


            participant = record;

            showCompletion();


        } catch (error) {

            console.error(error);

            errorMessage.textContent =

                "Unable to save your survey. " +

                "Please ask the researcher for assistance.";

            submitButton.disabled = false;

        }

    }

);


/* Show Completion Screen */

function showCompletion() {

    surveyReady = false;

    surveySection.hidden = true;

    completionSection.hidden = false;


    document.getElementById(
        "completed-participant"
    ).textContent = participant.participantID;


    window.scrollTo(0, 0);

}


/* Initialize Survey */

surveyReady = loadParticipant();

if (surveyReady) {

    renderQuestions();

}
