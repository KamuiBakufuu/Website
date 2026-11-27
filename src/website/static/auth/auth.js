// Firebase-Module per CDN importieren
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Für Firestore Datenbank
import { 
    getFirestore, 
    doc, 
    setDoc, 
    updateDoc, 
    increment, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Firebase-Konfiguration
const firebaseConfig = {
    apiKey: "AIzaSyBr58JEf83wtJCTwAz1JgFPTa-T7aevHNU",
    authDomain: "eroberer-3000.firebaseapp.com",
    projectId: "eroberer-3000",
    storageBucket: "eroberer-3000.firebasestorage.app",
    messagingSenderId: "941189273111",
    appId: "1:941189273111:web:ed3209a8c3b1df4ba02e52",
    measurementId: "G-29KR79VK6Z"
};

// Firebase, Firestore & Auth initialisieren
export const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
export const db = getFirestore(app); // Datenbank-Instanz exportieren

// DOM-Elemente abgreifen
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const logoutBtn = document.getElementById("logout-btn");
const userStatus = document.getElementById("user-status");

const userEmailSpan = document.getElementById("user-email");
const userPointsSpan = document.getElementById("user-points"); // Für die Punkteanzeige
const navLoginBtn = document.getElementById("nav-login-btn");
const navLogoutBtn = document.getElementById("nav-logout-btn");

let unsubscribePoints = null; // Unsubscribe-Funktion für Echtzeit-Listener

// Login-Zustand überwachen
onAuthStateChanged(auth, (user) => {
    console.log("Firebase Auth status: ", user);
    if (user) {
        // Nutzer ist angemeldet
        const nameToDisplay = user.displayName || user.email
        if (userEmailSpan) userEmailSpan.innerText = nameToDisplay;
        if (navLoginBtn) navLoginBtn.style.display = "none";
        if (navLogoutBtn) navLogoutBtn.style.display = "inline-block";

        // Nutzerdokument in Firestore anlegen
        initUserData(user);
    } else {
        // Nutzer ist nicht angemeldet
        if (userEmailSpan) userEmailSpan.innerText = "";
        if (navLoginBtn) navLoginBtn.style.display = "inline-block";
        if (navLogoutBtn) navLogoutBtn.style.display = "none";

        if (unsubscribePoints) {
            unsubscribePoints();
            unsubscribePoints = null;
        }
    }
});


// Nutzer-Dokument initialisieren & Punkte live abhören
async function initUserData(user) {
    const userRef = doc(db, "users", user.uid);

    // Stellt sicher, dass das Nutzer-Dokument existiert
    await setDoc(userRef, {
        displayName: user.displayName || user.email.split("@")[0],
        email: user.email
    }, { merge: true }); // merge: true überschreibt bestehende Daten wie Punkte nicht!

    // Echtzeit-Verbindung zur Datenbank: Bei Punktänderungen wird die UI automatisch aktualisiert
    unsubscribePoints = onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            const points = data.points || 0;
            if (userPointsSpan) {
                userPointsSpan.innerText = `${points} Punkte`;
            }
        }
    });
}

// Funktion zum Erhöhen der Punkte (z. B. nach richtiger Antwort)
export async function addPoints(amount) {
    const user = auth.currentUser;
    if (!user) {
        alert("Bitte melde dich an, um Punkte zu sammeln!");
        return;
    }

    const userRef = doc(db, "users", user.uid);

    try {
        // Atomares Hochzählen der Punkte in Firestore
        await updateDoc(userRef, {
            points: increment(amount)
        });
        console.log(`${amount} Punkte erfolgreich hinzugefügt!`);
    } catch (error) {
        console.error("Fehler beim Speichern der Punkte:", error);
    }
}


// Event-Listener für den Abmelden-Button oben rechts
if (navLogoutBtn) {
    navLogoutBtn.addEventListener("click", () => {
        signOut(auth).then(() => {
            alert("Erfolgreich abgemeldet!");
        });
    });
}

// Registrierung
if (registerBtn) {
    registerBtn.addEventListener("click", () => {
        const email = emailInput.value;
        const password = passwordInput.value;

        createUserWithEmailAndPassword(auth, email, password)
            .then((userCredential) => {
                alert("Konto erfolgreich erstellt!");
            })
            .catch((error) => {
                alert("Fehler bei Registrierung: " + error.message);
            });
    });
}

// Login
if (loginBtn) {
    loginBtn.addEventListener("click", () => {
        const email = emailInput.value;
        const password = passwordInput.value;

        signInWithEmailAndPassword(auth, email, password)
            .then((userCredential) => {
                alert("Erfolgreich angemeldet!");
            })
            .catch((error) => {
                alert("Fehler beim Login: " + error.message);
            });
    });
}

// Logout (böse)
if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
        signOut(auth).then(() => {
            alert("Erfolgreich abgemeldet!");
        });
    });
}

// Login-Zustand überwachen (automatische Aktualisierung der UI)
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Nutzer ist angemeldet
        // userStatus.innerText = `Eingeloggt als: ${user.email}`;
        loginBtn.style.display = "none";
        registerBtn.style.display = "none";
        logoutBtn.style.display = "inline-block";
    } else {
        // Kein Nutzer angemeldet
        userStatus.innerText = "Nicht angemeldet";
        loginBtn.style.display = "inline-block";
        registerBtn.style.display = "inline-block";
        logoutBtn.style.display = "none";
    }
});

// Karten Farbe
function getRandomTerritoryColor() {
    const colors = ["#FFCC00", "#00E5FF", "#FF4081", "#76FF03", "#FF6E40", "#E040FB", "#1DE9B6"];
    return colors[Math.floor(Math.random() * colors.length)];
}

export async function createUserProfile(user, username) {
    const userRef = doc(db, "users", user.uid);
    await setDoc(userRef, {
        username: username,
        color: getRandomTerritoryColor()
    });
}