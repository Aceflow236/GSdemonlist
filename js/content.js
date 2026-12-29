import { round, score, setLevelCount } from './score.js';

/**
 * Path to directory containing `_list.json` and all levels
 */
const dir = '/data';

const API = 'https://api.aredl.net/v2/api/aredl';

/** Only these AREDL users are included */
const PLAYERS = [
    'hazelpawz',
    'dragonlightttv',
    'c0mb_u5',
    'mrnaples69',
    'bho_52',
    'gg.cronus.101',
    'xxgaalexx',
];

/** Every level at least one of PLAYERS has beaten, hardest first */
export async function fetchList() {
    const results = await Promise.allSettled(
        PLAYERS.map(async (name) => {
            const res = await fetch(`${API}/profile/user/${name}`);
            if (!res.ok) throw new Error(res.status);
            return res.json();
        }),
    );

    const levels = new Map();
    const failed = [];
    results.forEach((result, i) => {
        if (result.status === 'rejected') {
            failed.push([null, PLAYERS[i]]);
            return;
        }
        const player = result.value;
        player.records.forEach((r) => {
            if (!r.level.position) return;
            if (!levels.has(r.level.id)) {
                levels.set(r.level.id, {
                    uuid: r.level.id,
                    id: r.level.level_id,
                    name: r.level.name,
                    position: r.level.position,
                    author: '',
                    creators: [],
                    verifier: '',
                    verification: '',
                    percentToQualify: 100,
                    password: '-',
                    records: [],
                });
            }
            const level = levels.get(r.level.id);
            const link = r.hide_video ? '' : r.video_url;
            level.records.push({
                user: player.global_name,
                link,
                percent: 100,
                mobile: r.mobile,
            });
            // The level's preview video: prefer a YouTube one
            if (link && (!level.verification || /youtu/.test(link) && !/youtu/.test(level.verification))) {
                level.verification = link;
            }
        });
    });

    if (failed.length === PLAYERS.length) return null;

    const list = [...levels.values()]
        .sort((a, b) => a.position - b.position)
        .map((level) => [level, null]);
    setLevelCount(list.length);
    return [...list, ...failed];
}

/** Creators, publisher and verifier, loaded when a level is opened */
export async function loadDetails(level) {
    if (!level || level.loaded) return;
    try {
        const res = await fetch(`${API}/levels/${level.uuid}`);
        if (!res.ok) return;
        const d = await res.json();
        level.author = d.publisher.global_name;
        level.creators = d.creators.map((c) => c.global_name);
        level.verifier = d.verifications[0]?.submitted_by.global_name ?? 'Unknown';
        level.loaded = true;
    } catch (e) {
        console.error(`Failed to load details for ${level.name}.`, e);
    }
}

export async function fetchEditors() {
    try {
        const editorsResults = await fetch(`${dir}/_editors.json`);
        const editors = await editorsResults.json();
        return editors;
    } catch {
        return null;
    }
}

export async function fetchLeaderboard() {
    const list = await fetchList();

    const scoreMap = {};
    const errs = [];
    list.forEach(([level, err], rank) => {
        if (err) {
            errs.push(err);
            return;
        }

        // Records
        level.records.forEach((record) => {
            const user = Object.keys(scoreMap).find(
                (u) => u.toLowerCase() === record.user.toLowerCase(),
            ) || record.user;
            scoreMap[user] ??= {
                verified: [],
                completed: [],
                progressed: [],
            };
            const { completed, progressed } = scoreMap[user];
            if (record.percent === 100) {
                completed.push({
                    rank: rank + 1,
                    level: level.name,
                    score: score(rank + 1, 100, level.percentToQualify),
                    link: record.link,
                });
                return;
            }

            progressed.push({
                rank: rank + 1,
                level: level.name,
                percent: record.percent,
                score: score(rank + 1, record.percent, level.percentToQualify),
                link: record.link,
            });
        });
    });

    // Wrap in extra Object containing the user and total score
    const res = Object.entries(scoreMap).map(([user, scores]) => {
        const { verified, completed, progressed } = scores;
        const total = [verified, completed, progressed]
            .flat()
            .reduce((prev, cur) => prev + cur.score, 0);

        return {
            user,
            total: round(total),
            ...scores,
        };
    });

    // Sort by total score
    return [res.sort((a, b) => b.total - a.total), errs];
}