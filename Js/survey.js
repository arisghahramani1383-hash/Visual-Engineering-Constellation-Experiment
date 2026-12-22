"use strict";

/* ==========================================
   GROUP B — FINAL SURVEY

   Visual Information Engineering
   Ritsumeikan University

   Counterbalanced Constellation Experiment

   Survey Version 2
========================================== */


/* ==========================================
   1. STORAGE SETTINGS
========================================== */

const REGISTRATION_KEY =
    "groupBRegistrations";

const RESULTS_KEY =
    "groupBResults";

const SESSION_KEY =
    "activeParticipant";

const SURVEY_VERSION = 2;


/* ==========================================
   2. FINAL SURVEY QUESTIONS

   1 — Strongly disagree
   2 — Disagree
   3 — Neutral
   4 — Agree
   5 — Strongly agree

   Edit this section if the survey
   questions need to be changed later.
========================================== */

const questions = [

    /* Instruction clarity */

    {

        id: "q1",

        text:

            "I understood what I was asked to draw."

    },


    /* Drawing interface usability */

    {

        id: "q2",

        text:

            "I could select the stars I intended to connect."

    },


    /* With Reference condition */

    {

        id: "q3",

        text:

            "I found it easy to reconstruct the Chinese constellations when the gold Western reference lines were visible."

    },


    /* Without Reference condition */

    {

        id: "q4",

        text:

            "I found it easy to reconstruct the Chinese constellations when no gold Western reference lines were visible."

    },


    /* Visual distinction */

    {

        id: "q5",

        text:

            "I could tell the gold reference lines apart from the blue lines I drew."

    }

];


/* ==========================================
   3. PAGE ELEMENTS
========================================== */

const byId = id =>

    document.getElementById(id);


const form = byId(

    "survey-form"

);


const container = byId(

    "survey-questions"

);


const commentsInput = byId(

    "additional-comments"

);


const submitButton = byId(

    "submit-survey"

);


const errorBox = byId(

    "survey-error"

);


/* ==========================================
   4. AUTOMATIC SAVE INDICATOR
========================================== */

const saveNote = document.createElement("p");


saveNote.id = "survey-save-status";


saveNote.setAttribute(

    "role",

    "status"

);


saveNote.style.cssText = `

    font-size: 13px;

    margin: 12px 16px 12px 0;

    color: #adc9b5;

`;


submitButton.before(saveNote);


/* ==========================================
   5. SURVEY VARIABLES
========================================== */

const ratings = [

    "Strongly disagree",

    "Disagree",

    "Neutral",

    "Agree",

    "Strongly agree"

];


/* Protect against incompatible survey drafts */

const signature = JSON.stringify(questions);


/* Participant responses */

const answers = {};


/* Rating button collection */

const buttons = [];


/* Current participant */

let user;


/* Saved record revision */

let revision;


/* Survey availability */

let surveyReady = false;


/* ==========================================
   6. GENERAL VALIDATION
========================================== */

function check(ok, message) {

    if (!ok) {

        throw new Error(message);

    }

}


/* ==========================================
   7. RETRIEVE ACTIVE PARTICIPANT
========================================== */

function session() {

    return JSON.parse(

        sessionStorage.getItem(SESSION_KEY)

        || "null"

    );

}


/* ==========================================
   8. VERIFY PARTICIPANT IDENTITY
========================================== */

function matches(p) {

    return p && [

        "participantID",

        "experimentID",

        "condition",

        "dataset"

    ].every(

        key => p[key] === user[key]

    );

}


/* ==========================================
   9. RETRIEVE EXPERIMENT RECORD

   Confirm that the participant:

   - Is registered
   - Has a valid allocation
   - Completed Day 1
   - Completed Day 2
   - Has six results per session
========================================== */

function findRecord() {

    check(

        matches(session()),

        "Your login changed. Please log in again."

    );


    /* Read registration records */

    const registrations = JSON.parse(

        localStorage.getItem(REGISTRATION_KEY)

        || "[]"

    );


    /* Read experiment results */

    const rows = JSON.parse(

        localStorage.getItem(RESULTS_KEY)

        || "[]"

    );


    /* Identify matching participant */

    const belongs = p =>

        p.participantID === user.participantID ||

        p.experimentID === user.experimentID;


    const regs = registrations.filter(

        belongs

    );


    /* Validate registration */

    check(

        regs.length === 1 &&

        matches(regs[0]) &&

        regs[0].questionnaireCompleted &&

        regs[0].allocationStatus === "assigned",

        "Registration could not be verified."

    );


    /* Find experiment result */

    const found = rows.filter(

        belongs

    );


    const r = found[0];


    /* Validate experiment record */

    check(

        found.length === 1 &&

        matches(r) &&

        r.recordVersion === 3 &&

        Number.isInteger(r.revision),

        "A unique experiment record could not be verified."

    );


    /* Confirm both sessions are complete */

    check(

        r.completed &&

        r.day1CompletedAt &&

        r.delayedStartedAt &&

        r.day2CompletedAt &&

        [

            r.immediateResults,

            r.delayedResults

        ].every(

            a =>

                Array.isArray(a) &&

                a.length === 6

        ),

        "Please complete both sessions before taking the survey."

    );


    return {

        rows,

        r

    };

}


/* ==========================================
   10. VALIDATE RATING RESPONSE
========================================== */

function valid(value) {

    return (

        Number.isInteger(value) &&

        value >= 1 &&

        value <= 5

    );

}


/* ==========================================
   11. UPDATE PROGRESS INDICATOR
========================================== */

function updateProgress() {

    const total = questions.length;


    /* Count answered questions */

    const count = questions.filter(

        q => valid(answers[q.id])

    ).length;


    /* Update progress text */

    byId(

        "survey-progress-text"

    ).textContent =

        count + " / " + total;


    /* Update progress bar */

    byId(

        "survey-progress-bar"

    ).style.width =

        (100 * count / total) + "%";


    /* Enable comments when available */

    commentsInput.disabled =

        !surveyReady;


    /* Submission becomes available only
       after all required ratings are given. */

    submitButton.disabled =

        !surveyReady ||

        count !== total;


    /* Update selected rating buttons */

    for (const {

        button,

        id,

        value

    } of buttons) {

        const chosen =

            answers[id] === value;


        button.disabled =

            !surveyReady;


        button.classList.toggle(

            "selected",

            chosen

        );


        button.setAttribute(

            "aria-pressed",

            String(chosen)

        );

    }

}


/* ==========================================
   12. HANDLE SURVEY ERRORS

   Prevent conflicting data from being saved.
========================================== */

function stop(error) {

    surveyReady = false;


    saveNote.textContent = "";


    errorBox.textContent =

        error.message +

        " Please contact the researcher.";


    updateProgress();

}


/* ==========================================
   13. FINAL COMPLETION SCREEN
========================================== */

function finish() {

    surveyReady = false;


    /* Display completed participant ID */

    byId(

        "completed-participant"

    ).textContent =

        user.participantID;


    /* Hide survey form */

    byId(

        "survey-section"

    ).hidden = true;


    /* Display completion message */

    byId(

        "survey-completion"

    ).hidden = false;


    /* End the current participant session */

    if (matches(session())) {

        sessionStorage.removeItem(

            SESSION_KEY

        );

    }


    /* Return to top of page */

    window.scrollTo(0, 0);

}


/* ==========================================
   14. SAVE SURVEY DATA

   Supports:

   - Automatic draft saving
   - Final submission
   - Participant-specific responses
   - Existing experiment preservation
   - Revision conflict protection
========================================== */

function persist(final) {

    if (!surveyReady) {

        return;

    }


    try {

        const {

            rows,

            r

        } = findRecord();


        /* Prevent duplicate submissions */

        if (r.surveyCompleted) {

            return finish();

        }


        /* Prevent overwriting newer data */

        check(

            r.revision === revision,

            "A newer version exists. Please reopen the survey."

        );


        const time =

            new Date().toISOString();


        /* Record survey starting time */

        r.surveyStartedAt ||= time;


        /* ==================================
           FINAL SURVEY SUBMISSION
        ================================== */

        if (final) {

            r.surveyVersion =

                SURVEY_VERSION;


            /* Store the question ID,
               complete text and response. */

            r.surveyAnswers = questions.map(

                q => ({

                    questionID: q.id,

                    questionText: q.text,

                    answer: answers[q.id]

                })

            );


            /* Store optional comments */

            r.additionalComments =

                commentsInput.value.trim();


            /* Record completion information */

            r.surveyCompletedAt = time;

            r.surveyCompleted = true;


            /* Remove unfinished draft */

            delete r.surveyDraft;

        }


        /* ==================================
           AUTOMATIC DRAFT SAVING
        ================================== */

        else {

            r.surveyDraft = {

                version:

                    SURVEY_VERSION,


                questionSignature:

                    signature,


                answers: {

                    ...answers

                },


                additionalComments:

                    commentsInput.value,


                updatedAt:

                    time

            };

        }


        /* ==================================
           UPDATE PARTICIPANT RECORD
        ================================== */

        r.revision++;

        r.savedAt = time;


        /* Save before displaying confirmation */

        localStorage.setItem(

            RESULTS_KEY,

            JSON.stringify(rows)

        );


        revision = r.revision;


        errorBox.textContent = "";


        /* Display successful submission */

        if (final) {

            finish();

        } else {

            saveNote.textContent =

                "✓ Progress saved";

        }


    } catch (error) {


        /* Handle insufficient browser storage */

        if (error.name === "QuotaExceededError") {

            saveNote.textContent = "";


            errorBox.textContent =

                "Storage full. Keep this page open " +

                "and contact the researcher. " +

                "Your latest changes were not saved.";

        } else {

            stop(error);

        }

    }

}


/* ==========================================
   15. AUTOMATIC SAVE FUNCTION
========================================== */

function autoSaveSurvey() {

    persist(false);

}


/* ==========================================
   16. GENERATE SURVEY QUESTIONS

   Questions are generated dynamically.

   The same questionnaire is displayed
   to both experimental groups.
========================================== */

function renderQuestions() {

    container.innerHTML = "";


    questions.forEach(

        (q, index) => {


            /* ==================================
               Create question card
            ================================== */

            const card = document.createElement(

                "section"

            );


            card.className = "survey-card";


            /* Question number */

            const number = document.createElement(

                "p"

            );


            number.className = "question-number";


            number.textContent =

                "Question " + (index + 1);


            card.appendChild(number);


            /* ==================================
               Question heading
            ================================== */

            const heading = document.createElement(

                "h2"

            );


            heading.id =

                "heading-" + q.id;


            heading.textContent =

                q.text;


            card.appendChild(heading);


            /* ==================================
               Rating button container
            ================================== */

            const group = document.createElement(

                "div"

            );


            group.className =

                "rating-options";


            group.setAttribute(

                "role",

                "group"

            );


            group.setAttribute(

                "aria-labelledby",

                heading.id

            );


            /* ==================================
               Create five rating buttons
            ================================== */

            ratings.forEach(

                (label, i) => {

                    const value = i + 1;


                    const button =

                        document.createElement(

                            "button"

                        );


                    button.type = "button";


                    button.className =

                        "rating-option";


                    button.textContent =

                        String(value);


                    button.dataset.value =

                        String(value);


                    /* Accessibility label */

                    button.setAttribute(

                        "aria-label",

                        value + " — " + label

                    );


                    /* ==========================
                       Handle rating selection
                    ========================== */

                    button.addEventListener(

                        "click",

                        () => {

                            if (!surveyReady) {

                                return;

                            }


                            /* Store selected answer */

                            answers[q.id] = value;


                            /* Update appearance */

                            updateProgress();


                            /* Save immediately */

                            autoSaveSurvey();

                        }

                    );


                    /* Store rating button reference */

                    buttons.push({

                        button,

                        id: q.id,

                        value

                    });


                    group.appendChild(button);

                }

            );


            card.appendChild(group);


            /* ==================================
               Rating scale labels
            ================================== */

            const labels = document.createElement(

                "div"

            );


            labels.className =

                "survey-rating-labels";


            labels.innerHTML =

                "<span>Strongly disagree</span>" +

                "<span>Strongly agree</span>";


            card.appendChild(labels);


            /* Add completed question card */

            container.appendChild(card);

        }

    );

}


/* ==========================================
   17. SAVE OPTIONAL COMMENTS
========================================== */

commentsInput.addEventListener(

    "input",

    autoSaveSurvey

);


/* ==========================================
   18. FINAL SURVEY SUBMISSION
========================================== */

form.addEventListener(

    "submit",

    event => {

        event.preventDefault();


        if (!surveyReady) {

            return;

        }


        /* Check every required question */

        if (

            !questions.every(

                q => valid(answers[q.id])

            )

        ) {

            errorBox.textContent =

                "Please answer all five questions.";


            return;

        }


        /* Submit and preserve experiment results */

        persist(true);

    }

);


/* ==========================================
   19. VERIFY CURRENT SURVEY STATE

   Prevent outdated pages from overwriting
   participant responses.
========================================== */

function checkCurrent() {

    if (!surveyReady) {

        return;

    }


    try {

        const {

            r

        } = findRecord();


        /* Already submitted in another tab */

        if (r.surveyCompleted) {

            return finish();

        }


        /* Detect changes made elsewhere */

        check(

            r.revision === revision,

            "Survey changed in another tab. " +

            "Please reopen it."

        );


    } catch (error) {

        stop(error);

    }

}


/* ==========================================
   20. BROWSER STORAGE MONITORING
========================================== */

window.addEventListener(

    "storage",

    checkCurrent

);


/* ==========================================
   21. CHECK PAGE RESTORATION
========================================== */

window.addEventListener(

    "pageshow",

    checkCurrent

);


/* ==========================================
   22. IPAD SLEEP AND TAB SWITCHING
========================================== */

document.addEventListener(

    "visibilitychange",

    () => {

        if (!document.hidden) {

            checkCurrent();

        }

    }

);


/* ==========================================
   23. INITIALIZE FINAL SURVEY
========================================== */

function initializeSurvey() {

    try {

        /* Retrieve active participant */

        user = session();


        /* ==================================
           Validate participant information
        ================================== */

        check(

            user?.experimentID &&

            /^P[0-9]{3}$/.test(

                user.participantID

            ) &&

            ["WR", "NR"].includes(

                user.condition

            ) &&

            ["6A", "6B"].includes(

                user.dataset

            ),

            "Please log in with your participant ID."

        );


        /* ==================================
           Retrieve saved experiment
        ================================== */

        const {

            r

        } = findRecord();


        /* Prevent repeated survey completion */

        if (r.surveyCompleted) {

            return finish();

        }


        /* Store current record revision */

        revision = r.revision;


        /* Display participant ID */

        byId(

            "participant-display"

        ).textContent =

            "Participant " +

            user.participantID;


        /* ==================================
           Restore unfinished survey
        ================================== */

        const draft = r.surveyDraft;


        if (draft) {


            /* Ensure answers belong to the
               current questionnaire version. */

            check(

                draft.version === SURVEY_VERSION &&

                draft.questionSignature === signature,

                "This draft belongs to a different " +

                "survey version."

            );


            /* Restore previous ratings */

            for (const q of questions) {

                const v =

                    draft.answers?.[q.id];


                if (valid(v)) {

                    answers[q.id] = v;

                }

            }


            /* Restore previous comments */

            commentsInput.value =

                draft.additionalComments || "";

        }


        /* ==================================
           Display survey
        ================================== */

        renderQuestions();


        surveyReady = true;


        updateProgress();


        /* ==================================
           Display restoration confirmation
           or record initial starting time.
        ================================== */

        if (draft) {

            saveNote.textContent =

                "✓ Previous progress restored";

        } else {

            autoSaveSurvey();

        }


    } catch (error) {

        stop(error);

    }

}


/* ==========================================
   24. START APPLICATION
========================================== */

initializeSurvey();


/* ==========================================
   END OF FINAL SURVEY CONTROLLER
========================================== */