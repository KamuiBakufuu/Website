import { 
    getFirestore, 
    doc, 
    getDoc, 
    collection, 
    getDocs 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

const db = getFirestore();

export async function loadSubjectMapData(subjectId) {
    const subjectSnap = await getDoc(doc(db, "subjects", subjectId));
    const totalPoints = subjectSnap.exists() ? subjectSnap.data().totalPointsInExistence: 0;

    if (totalPoints === 0) {
        return [];
    }

    const standingsSnap = await getDocs(collection(db, "subjects", subjectId, "standings"));
    const territories = [];
    standingsSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if(data.points > 0) {
            territories.push({
                userId: docSnap.id,
                username: username,
                color: data.color,
                points: data.points,
                percentage: (data.points / totalPoints) * 100
            });
        }
    });

    return territories;
}