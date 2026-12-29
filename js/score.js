/**
 * Numbers of decimal digits to round to
 */
const scale = 3;

const MAX_POINTS = 500; // points for #1
const MIN_POINTS = 1; // points for the last level

/** Number of levels on the list, set by fetchList() */
let nbLevels = 150;

export function setLevelCount(n) {
    nbLevels = n;
}

/** f(x) = a / sqrt((x - 1) / 50 + b) - 100, with f(1) = max and f(nbLevels) = min */
function points(rank) {
    if (nbLevels <= 1) return MAX_POINTS;
    const ratio = (100 + MAX_POINTS) / (100 + MIN_POINTS);
    const b = (nbLevels - 1) / 50 / (ratio ** 2 - 1);
    const a = (100 + MAX_POINTS) * Math.sqrt(b);
    return a / Math.sqrt((rank - 1) / 50 + b) - 100;
}

/**
 * Calculate the score awarded when having a certain percentage on a list level
 * @param {Number} rank Position on the list
 * @param {Number} percent Percentage of completion
 * @param {Number} minPercent Minimum percentage required
 * @returns {Number}
 */
export function score(rank, percent, minPercent) {
    let score = points(rank) *
        ((percent - (minPercent - 1)) / (100 - (minPercent - 1)));

    score = Math.max(0, score);

    if (percent != 100) {
        return round(score - score / 3);
    }

    return round(score);
}

export function round(num) {
    if (!('' + num).includes('e')) {
        return +(Math.round(num + 'e+' + scale) + 'e-' + scale);
    } else {
        var arr = ('' + num).split('e');
        var sig = '';
        if (+arr[1] + scale > 0) {
            sig = '+';
        }
        return +(
            Math.round(+arr[0] + 'e' + sig + (+arr[1] + scale)) +
            'e-' +
            scale
        );
    }
}