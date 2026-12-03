
/* ==========================================
   GROUP B — SCORING SYSTEM
========================================== */


/* Normalize connections */

function connectionKey(connection) {

    return JSON.stringify(

        connection.map(String).sort()

    );

}


/* Normalize constellation names */

function normalizeName(name) {

    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

}


/* Evaluate Chinese constellation name */

function evaluateName(answer, constellation) {

    const acceptedNames = [

        constellation.chineseName,

        ...(constellation.acceptedChineseNames || [])

    ];

    const normalizedAnswer = normalizeName(answer);

    return normalizedAnswer !== "" &&

        acceptedNames.some(name =>

            normalizeName(name) === normalizedAnswer

        );

}


/* Evaluate drawing */

function calculateScore(
    userConnections,
    constellation,
    nameAnswer = ""
) {

    /* Chinese constellation = correct answer */

    const correctConnections = new Set(

        constellation.chineseLines.map(connectionKey)

    );


    const submittedConnections = new Set(

        userConnections.map(connectionKey)

    );


    let correct = 0;
    let incorrect = 0;
    let missed = 0;


    submittedConnections.forEach(connection => {

        if (correctConnections.has(connection)) {

            correct++;

        } else {

            incorrect++;

        }

    });


    correctConnections.forEach(connection => {

        if (!submittedConnections.has(connection)) {

            missed++;

        }

    });


    const precision = correct + incorrect > 0

        ? correct / (correct + incorrect)

        : 0;


    const recall = correct + missed > 0

        ? correct / (correct + missed)

        : 0;


    /* F1 drawing accuracy */

    const denominator =

        2 * correct + incorrect + missed;


    const score = denominator > 0

        ? (2 * correct / denominator) * 100

        : 0;


    return {

        constellationID: constellation.id,

        westernName: constellation.westernName,

        chineseName: constellation.chineseName,

        userConnections: userConnections,

        correct: correct,

        incorrect: incorrect,

        missed: missed,

        precision: precision,

        recall: recall,

        score: Number(score.toFixed(2)),

        nameAnswer: nameAnswer,

        nameCorrect: evaluateName(
            nameAnswer,
            constellation
        )

    };

}


/* Average drawing score */

function averageScore(results) {

    if (!results.length) {

        return 0;

    }

    const total = results.reduce(

        (sum, result) => sum + result.score,

        0

    );

    return Number(

        (total / results.length).toFixed(2)

    );

}


/* Average name recognition score */

function averageNameScore(results) {

    if (!results.length) {

        return 0;

    }

    const correctNames = results.filter(

        result => result.nameCorrect

    ).length;

    return Number(

        (correctNames / results.length * 100)
            .toFixed(2)

    );

}
