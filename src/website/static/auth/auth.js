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

// Firebase, Firestore & Auth initialisieren und ALLE exportieren
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// DOM-Elemente abgreifen
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const logoutBtn = document.getElementById("logout-btn");
const userStatus = document.getElementById("user-status");

const userEmailSpan = document.getElementById("user-email");
const userPointsSpan = document.getElementById("user-points");
const navLoginBtn = document.getElementById("nav-login-btn");
const navLogoutBtn = document.getElementById("nav-logout-btn");

let unsubscribePoints = null;

// Login-Zustand überwachen
onAuthStateChanged(auth, (user) => {
    if (user) {
        const nameToDisplay = user.displayName || user.email;
        if (userEmailSpan) userEmailSpan.innerText = nameToDisplay;
        if (navLoginBtn) navLoginBtn.style.display = "none";
        if (navLogoutBtn) navLogoutBtn.style.display = "inline-block";

        if (userStatus) userStatus.innerText = `Eingeloggt als: ${user.email}`;
        if (loginBtn) loginBtn.style.display = "none";
        if (registerBtn) registerBtn.style.display = "none";
        if (logoutBtn) logoutBtn.style.display = "inline-block";

        initUserData(user);
    } else {
        if (userEmailSpan) userEmailSpan.innerText = "";
        if (userPointsSpan) userPointsSpan.innerText = "";
        if (navLoginBtn) navLoginBtn.style.display = "inline-block";
        if (navLogoutBtn) navLogoutBtn.style.display = "none";

        if (userStatus) userStatus.innerText = "Nicht angemeldet";
        if (loginBtn) loginBtn.style.display = "inline-block";
        if (registerBtn) registerBtn.style.display = "inline-block";
        if (logoutBtn) logoutBtn.style.display = "none";

        if (unsubscribePoints) {
            unsubscribePoints();
            unsubscribePoints = null;
        }
    }
});

// Nutzer-Dokument initialisieren & Punkte live abhören
async function initUserData(user) {
    const userRef = doc(db, "users", user.uid);

    try {
        await setDoc(userRef, {
            displayName: user.displayName || user.email.split("@")[0],
            email: user.email
        }, { merge: true });

        if (unsubscribePoints) unsubscribePoints();
        unsubscribePoints = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                const points = data.points || 0;
                if (userPointsSpan) {
                    userPointsSpan.innerText = `${points} Punkte`;
                }
            }
        });
    } catch (error) {
        console.error("Fehler bei initUserData (Firestore):", error);
    }
}

// Funktion zum Erhöhen der Punkte
export async function addPoints(amount) {
    const user = auth.currentUser;
    if (!user) {
        alert("Bitte melde dich an, um Punkte zu sammeln!");
        return;
    }

    const userRef = doc(db, "users", user.uid);

    try {
        await updateDoc(userRef, {
            points: increment(amount)
        });
    } catch (error) {
        console.error("Fehler beim Speichern der Punkte:", error);
    }
}

if (navLogoutBtn) {
    navLogoutBtn.addEventListener("click", () => {
        signOut(auth).then(() => {
            alert("Erfolgreich abgemeldet!");
        });
    });
}

if (registerBtn) {
    registerBtn.addEventListener("click", () => {
        const email = emailInput.value;
        const password = passwordInput.value;

        createUserWithEmailAndPassword(auth, email, password)
            .then(() => {
                alert("Konto erfolgreich erstellt!");
            })
            .catch((error) => {
                alert("Fehler bei Registrierung: " + error.message);
            });
    });
}

if (loginBtn) {
    loginBtn.addEventListener("click", () => {
        const email = emailInput.value;
        const password = passwordInput.value;

        signInWithEmailAndPassword(auth, email, password)
            .then(() => {
                alert("Erfolgreich angemeldet!");
            })
            .catch((error) => {
                alert("Fehler beim Login: " + error.message);
            });
    });
}

if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
        signOut(auth).then(() => {
            alert("Erfolgreich abgemeldet!");
        });
    });
}

function getRandomTerritoryColor() {
    const colors = ["#FFCC00", "#00E5FF", "#FF4081", "#76FF03", "#FF6E40", "#E040FB", "#1DE9B6"];
    return colors[Math.floor(Math.random() * colors.length)];
}

export async function createUserProfile(user, username) {
    const userRef = doc(db, "users", user.uid);
    await setDoc(userRef, {
        displayName: username,
        color: getRandomTerritoryColor()
    }, { merge: true });
}