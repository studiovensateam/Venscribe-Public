import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AuthProvider, useAuth } from "../../core/context/AuthContext";
import { invoke } from "@tauri-apps/api/core";
import App from "./App";
import Onboarding from "../onboarding/Onboarding";
import PillOverlay from "./PillOverlay";
import "./index.css";

const AuthenticatedApp: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [engineStatus, setEngineStatus] = useState<'checking' | 'ready' | 'missing'>('checking');
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(() => {
    // Check for either the old key or the new unified key
    return localStorage.getItem('venscribe_onboarding_complete') === 'true' ||
      localStorage.getItem('verba_onboarded') === 'true';
  });

  // Check Engine Status on Mount
  useEffect(() => {
    // HAR-004 FIX: NUCLEAR OPTION - Clear everything related to ports
    localStorage.removeItem('verba_backend_port');
    console.log("[MAIN] Cleared verba_backend_port from localStorage");

    invoke<string>('get_engine_status').then(res => {
      setEngineStatus(res as any);
    });
  }, []);

  // SEC-003: Watch for logout and reset onboarding if needed
  useEffect(() => {
    if (!isLoading && !user) {
      // If user logs out, we want them to go back to the sign-in step (Step 1 of Onboarding)
      // So we clear the local completion flags
      console.log("[AUTH] User signed out, resetting onboarding status...");
      localStorage.removeItem('venscribe_onboarding_complete');
      localStorage.removeItem('verba_onboarded');
      setHasCompletedOnboarding(false);
    }
  }, [user, isLoading]);

  if (isLoading || engineStatus === 'checking') {
    return (
      <div className="w-full h-screen bg-black flex items-center justify-center" aria-live="polite">
        <div className="text-white text-xs uppercase tracking-widest animate-pulse">Loading...</div>
      </div>
    );
  }


  // Phase 1: Onboarding
  if (!hasCompletedOnboarding) {
    return (
      <Onboarding
        onComplete={() => {
          localStorage.setItem('venscribe_onboarding_complete', 'true');
          localStorage.setItem('verba_onboarded', 'true');
          setHasCompletedOnboarding(true);
        }}
        isDarkMode={true}
      />
    );
  }

  return <App />;
};

import { ErrorBoundary } from "./components/ErrorBoundary";

const rootElement = document.getElementById("root");

if (rootElement) {
  const windowLabel = getCurrentWindow().label;

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          {windowLabel === "overlay" ? <PillOverlay /> : <AuthenticatedApp />}
        </AuthProvider>
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
