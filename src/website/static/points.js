import { 
    getFirestore, 
    doc, 
    getDoc, 
    writeBatch, 
    increment 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

const db = getFirestore();

/**
 * Call this whenever a player earns points in a subject.
 * @param {string} userId - The Firebase Auth UID
 * @param {string} subjectId - e.g., "maths" or "english"
 * @param {number} pointsEarned - e.g., 10
 */

export async function awardSubjectPoints(userId, subjectId, pointsEarned) {
    const userSnap = await getDoc(doc(db, "users", userId));
    if (!userSnap.exists()) {
        throw new Error("User profile not found!");
    }
    const { username, color } = userSnap.data();
    const batch = writeBatch(db);
    const subjectRef = doc(db, "subjects", subjectId);
    const standingRef = doc(db, "subjects", subjectId, "standings", userId);

    batch.update(subjectRef, {
        totalPointsInExistence: increment(pointsEarned)
    });

    batch.set(standingRef, {
        username: username,
        color: color,
        points: increment(pointsEarned)
    }, {merge: true});

    await batch.commit();
}