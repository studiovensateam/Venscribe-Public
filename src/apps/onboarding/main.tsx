
import React from "react";
import ReactDOM from "react-dom/client";
import Onboarding from "./Onboarding";
import { auth } from "../../core/firebase"; // Import auth
import "../../apps/main/index.css";

// Basic Onboarding Entry
const rootElement = document.getElementById("root");

if (rootElement) {
    document.documentElement.classList.add('dark'); // Force Dark Mode

    // Check auth status immediately
    const checkAuth = async () => {
        // Wait for auth to resolve
        await auth.authStateReady();
        // Check completion flag instead of just auth
        /* Force Onboarding to run for testing
        // const isComplete = localStorage.getItem("venscribe_onboarding_complete");
        // if (isComplete === "true") {
        //     window.location.href = "/index.html";
        //     return;
        // }
        */

        const handleComplete = () => {
            localStorage.setItem("venscribe_onboarding_complete", "true");
            // Redirect to main app entry point
            window.location.href = "/index.html";
        };

        ReactDOM.createRoot(rootElement).render(
            <React.StrictMode>
                <Onboarding onComplete={handleComplete} isDarkMode={true} />
            </React.StrictMode>
        );
    };

    checkAuth();
}
