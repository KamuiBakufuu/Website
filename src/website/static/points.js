import { db } from "/static/auth/auth.js";
import {
    doc,
    getDoc,
    collection,
    getDocs,
    writeBatch,
    increment
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

const PLAYER_COLORS = ["#EAB308", "#06B6D4", "#8B5CF6", "#10B981", "#EC4899", "#F97316", "#38BDF8"];

const SUBJECT_LABELS = {
    bv: "BV",
    english: "Englisch",
    german: "Deutsch",
    maths: "Mathe",
    physics: "Physik",
    ti: "TI"
};

function colorForUserId(userId) {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
    }
    return PLAYER_COLORS[hash % PLAYER_COLORS.length];
}

/**
 * Lädt alle Fächer aus der Firestore-Collection "subjects".
 */
export async function loadSubjects() {
    const snap = await getDocs(collection(db, "subjects"));
    const subjects = [];
    snap.forEach((docSnap) => {
        const data = docSnap.data();
        subjects.push({
            id: docSnap.id,
            name: data.name || SUBJECT_LABELS[docSnap.id] || docSnap.id.toUpperCase()
        });
    });
    return subjects;
}

/**
 * Vergibt Punkte an einen Spieler in einem Fach und aktualisiert Karte + Gesamtstand.
 */
export async function awardSubjectPoints(userId, subjectId, pointsEarned) {
    const userSnap = await getDoc(doc(db, "users", userId));
    if (!userSnap.exists()) {
        throw new Error("Nutzerprofil in Firestore nicht gefunden!");
    }

    const userData = userSnap.data();
    const displayName = userData.displayName || userData.username || userData.email?.split("@")[0] || "Spieler";
    const color = userData.color || colorForUserId(userId);

    const batch = writeBatch(db);
    const userRef = doc(db, "users", userId);
    const subjectRef = doc(db, "subjects", subjectId);
    const standingRef = doc(db, "subjects", subjectId, "standings", userId);

    batch.set(userRef, {
        points: increment(pointsEarned),
        color: color
    }, { merge: true });

    batch.set(subjectRef, {
        totalPointsInExistence: increment(pointsEarned)
    }, { merge: true });

    batch.set(standingRef, {
        displayName: displayName,
        color: color,
        points: increment(pointsEarned)
    }, { merge: true });

    await batch.commit();
}

/**
 * Lädt alle Spieler-Gebiete für ein Fach aus subjects/{subjectId}/standings.
 */
export async function loadSubjectMapData(subjectId) {
    const [subjectSnap, standingsSnap] = await Promise.all([
        getDoc(doc(db, "subjects", subjectId)),
        getDocs(collection(db, "subjects", subjectId, "standings"))
    ]);

    const rawEntries = [];
    let sumStandingsPoints = 0;

    standingsSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const pts = Number(data.points) || 0;
        if (pts > 0) {
            sumStandingsPoints += pts;
            rawEntries.push({
                userId: docSnap.id,
                username: data.displayName || data.username || "Unbekannt",
                color: data.color || colorForUserId(docSnap.id),
                points: pts
            });
        }
    });

    const subjectTotal = subjectSnap.exists() ? (Number(subjectSnap.data().totalPointsInExistence) || 0) : 0;
    const totalPoints = sumStandingsPoints > 0 ? sumStandingsPoints : subjectTotal;

    if (totalPoints <= 0 || rawEntries.length === 0) {
        return [];
    }

    return rawEntries.map((entry) => ({
        ...entry,
        percentage: (entry.points / totalPoints) * 100
    }));
}

/**
 * Legt echte Test-Gebiete in Firestore an (inkl. eurem echten User TKqXYI13WtezLdcReiUe5OzfPAQ2).
 */
export async function seedTestStandings(subjectId) {
    const batch = writeBatch(db);
    const subjectRef = doc(db, "subjects", subjectId);

    // Echten User aus "users" auslesen, falls vorhanden
    const realUid = "TKqXYI13WtezLdcReiUe5OzfPAQ2";
    const realUserSnap = await getDoc(doc(db, "users", realUid));
    const realUser = realUserSnap.exists()
        ? {
            userId: realUid,
            displayName: realUserSnap.data().displayName || "graugunter94",
            points: Number(realUserSnap.data().points) || 500,
            color: realUserSnap.data().color || "#EAB308"
        }
        : {
            userId: realUid,
            displayName: "graugunter94",
            points: 500,
            color: "#EAB308"
        };

    const testPlayers = [
        realUser,
        { userId: "test_anna", displayName: "Anna99", points: 380, color: "#06B6D4" },
        { userId: "test_lukas", displayName: "Lukas_M", points: 270, color: "#8B5CF6" },
        { userId: "test_sophie", displayName: "SophieK", points: 150, color: "#10B981" }
    ];

    const total = testPlayers.reduce((sum, p) => sum + p.points, 0);

    batch.set(subjectRef, {
        totalPointsInExistence: total
    }, { merge: true });

    testPlayers.forEach((player) => {
        const standingRef = doc(db, "subjects", subjectId, "standings", player.userId);
        batch.set(standingRef, {
            displayName: player.displayName,
            color: player.color,
            points: player.points
        }, { merge: true });
    });

    await batch.commit();
}