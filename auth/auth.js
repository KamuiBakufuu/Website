// Firebase-Module per CDN importieren
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 1. Deine Firebase-Konfiguration (Hier deine Daten eintragen)
const firebaseConfig = {
    apiKey: "AIzaSyBr58JEf83wtJCTwAz1JgFPTa-T7aevHNU",
    authDomain: "eroberer-3000.firebaseapp.com",
    projectId: "eroberer-3000",
    storageBucket: "eroberer-3000.firebasestorage.app",
    messagingSenderId: "941189273111",
    appId: "1:941189273111:web:ed3209a8c3b1df4ba02e52",
    measurementId: "G-29KR79VK6Z"
};

// 2. Firebase & Auth initialisieren
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// 3. DOM-Elemente abgreifen
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const logoutBtn = document.getElementById("logout-btn");
const userStatus = document.getElementById("user-status");

const userEmailSpan = document.getElementById("user-email");
const navLoginBtn = document.getElementById("nav-login-btn");
const navLogoutBtn = document.getElementById("nav-logout-btn");

// Login-Zustand überwachen
onAuthStateChanged(auth, (user) => {
    console.log("Firebase Auth status: ", user);
    if (user) {
        // Nutzer ist angemeldet
        if (userEmailSpan) userEmailSpan.innerText = user.email;
        if (navLoginBtn) navLoginBtn.style.display = "none";
        if (navLogoutBtn) navLogoutBtn.style.display = "inline-block";
    } else {
        // Nutzer ist nicht angemeldet
        if (userEmailSpan) userEmailSpan.innerText = "";
        if (navLoginBtn) navLoginBtn.style.display = "inline-block";
        if (navLogoutBtn) navLogoutBtn.style.display = "none";
    }
});

// Event-Listener für den Abmelden-Button oben rechts
if (navLogoutBtn) {
    navLogoutBtn.addEventListener("click", () => {
        signOut(auth).then(() => {
            alert("Erfolgreich abgemeldet!");
        });
    });
}

// 4. Registrierung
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

// 5. Login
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

// 6. Logout
logoutBtn.addEventListener("click", () => {
    signOut(auth).then(() => {
        alert("Erfolgreich abgemeldet!");
    });
});

// 7. Login-Zustand überwachen (automatische Aktualisierung der UI)
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Nutzer ist angemeldet
        userStatus.innerText = `Eingeloggt als: ${user.email}`;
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