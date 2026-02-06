import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyAYWf1ITUM4ubppDjy7GhnXKxdqg66gAJY",
    authDomain: "venscribe-app.firebaseapp.com",
    projectId: "venscribe-app",
    storageBucket: "venscribe-app.firebasestorage.app",
    messagingSenderId: "211913515758",
    appId: "1:211913515758:web:9a254d61d4d1da6b42c9ff",
    measurementId: "G-KDR5BX9C06"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;
