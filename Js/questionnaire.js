
let familiarityRating = 0;

const form = document.getElementById(
    "questionnaire-form"
);

const ratingButtons = document.querySelectorAll(
    "#star-rating button"
);

const ratingResult = document.getElementById(
    "rating-result"
);

const continueButton = document.getElementById(
    "continue-button"
);

const participantDisplay = document.getElementById(
    "participant-display"
);

const errorMessage = document.getElementById(
    "questionnaire-error"
);


/* Retrieve Participant Information */

let participant = null;

try {

    participant = JSON.parse(
        sessionStorage.getItem("activeParticipant")
    );

} catch (error) {

    console.error(error);

}


/* Validate Participant */

const validParticipant =
    participant &&
    /^P[0-9]{3}$/.test(participant.participantID) &&
    ["WR", "NR"].includes(participant.condition) &&
    ["6A", "6B"].includes(participant.dataset) &&
    participant.experimentID;


if (!validParticipant) {

    window.location.replace("index.html");

} else {

    participantDisplay.textContent =
        "Participant: " + participant.participantID;

}


/* Update Star Rating */

function updateRating(value) {

    familiarityRating = value;

    ratingButtons.forEach(button => {

        const starValue = Number(
            button.dataset.value
        );

        const selected =
            starValue <= familiarityRating;

        button.classList.toggle(
            "selected",
            selected
        );

        button.querySelector(".star").textContent =
            selected ? "★" : "☆";

        button.setAttribute(
            "aria-pressed",
            String(starValue === familiarityRating)
        );

    });

    ratingResult.textContent =
        familiarityRating + " / 10";

    continueButton.disabled = !validParticipant;

}


/* Star Selection */

ratingButtons.forEach(button => {

    const value = Number(button.dataset.value);

    button.setAttribute(
        "aria-label",
        value + " out of 10"
    );

    button.setAttribute(
        "aria-pressed",
        "false"
    );

    button.addEventListener("click", () => {

        updateRating(value);

    });

});


/* Restore Previous Selection */

if (
    validParticipant &&
    Number.isInteger(participant.familiarityRating) &&
    participant.familiarityRating >= 1 &&
    participant.familiarityRating <= 10
) {

    updateRating(participant.familiarityRating);

}


/* Submit Questionnaire */

form.addEventListener("submit", event => {

    event.preventDefault();

    if (!validParticipant) {
        return;
    }

    if (
        familiarityRating < 1 ||
        familiarityRating > 10
    ) {

        errorMessage.textContent =
            "Please select a rating.";

        return;

    }

    continueButton.disabled = true;

    try {

        participant.familiarityRating =
            familiarityRating;

        participant.questionnaireCompleted = true;

        participant.questionnaireCompletedAt =
            new Date().toISOString();


        sessionStorage.setItem(
            "activeParticipant",
            JSON.stringify(participant)
        );


        /* Save Initial Response */

        const savedQuestionnaires = JSON.parse(
            localStorage.getItem(
                "groupBQuestionnaires"
            ) || "[]"
        );

        const existingIndex =
            savedQuestionnaires.findIndex(
                item =>
                    item.experimentID ===
                    participant.experimentID
            );


        if (existingIndex >= 0) {

            savedQuestionnaires[existingIndex] =
                participant;

        } else {

            savedQuestionnaires.push(participant);

        }


        localStorage.setItem(
            "groupBQuestionnaires",
            JSON.stringify(savedQuestionnaires)
        );


        /* Return to Assigned Experiment */

        const experimentPage =
            participant.condition === "WR"
                ? "with-reference.html"
                : "no-reference.html";

        window.location.replace(
            experimentPage + "?resume=questionnaire"
        );

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            "Unable to save your response. " +
            "Please ask the researcher for assistance.";

        continueButton.disabled = false;

    }

});
