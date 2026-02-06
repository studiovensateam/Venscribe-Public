
import React, { useState, useEffect } from 'react';
import { X, Minus, ArrowLeft } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';
import { auth } from "../../core/firebase";
import Logo from '../../shared_components/Logo';
import StepSignIn from './StepSignIn';
import StepPermissions from './StepPermissions';
// import StepSegmentation from './StepSegmentation';
// import StepLocalAI from './StepLocalAI';
import StepShortcuts from './StepShortcuts';
import StepWelcome from './StepWelcome';
import StepEngine from './StepEngine';
import GlassCard from '../../shared_components/GlassCard';

interface OnboardingProps {
    onComplete: () => void;
    isDarkMode: boolean;
}

const Onboarding: React.FC<OnboardingProps> = ({ onComplete, isDarkMode }) => {
    const [currentStep, setCurrentStep] = useState(0); // 0 is Splash
    const [totalSteps] = useState(6); // Reduced count since we merged/removed steps
    const [isTransitioning, setIsTransitioning] = useState(false);
    const appWindow = getCurrentWindow();

    // Premium Abstract Background - MED-001 FIX: Using local gradient instead of external URL
    const desktopBackground = "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)";

    // Effect for Splash screen auto-transition
    React.useEffect(() => {
        if (currentStep === 0) {
            const timer = setTimeout(() => {
                handleNext();
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [currentStep]);

    const handleNext = () => {
        setIsTransitioning(true);
        setTimeout(() => {
            if (currentStep < totalSteps - 1) {
                setCurrentStep(prev => prev + 1);
                setIsTransitioning(false);
            } else {
                // Phase 3: Seamless Exit
                onComplete();
                // Note: No need to set isTransitioning false if we are unmounting
            }
        }, 500); // Wait for fade out
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setIsTransitioning(true);
            setTimeout(() => {
                setCurrentStep(prev => prev - 1);
                setIsTransitioning(false);
            }, 500);
        }
    };

    const handleMinimize = async () => {
        await appWindow.minimize();
    };

    const handleClose = async () => {
        await appWindow.close();
    };

    const handleMouseDown = async (e: React.MouseEvent) => {
        // Only trigger drag if clicking something that isn't a button or input
        // or if it's explicitly marked as a drag region
        const target = e.target as HTMLElement;
        const isButton = target.closest('button');
        const isInput = target.closest('input, textarea, select');

        if (!isButton && !isInput) {
            try {
                await invoke('start_drag');
            } catch (err) {
                console.error("Manual drag failed:", err);
            }
        }
    };

    // Dynamic Taskbar Icon Sync
    useEffect(() => {
        invoke('ping_me').catch(() => { });
        invoke('set_theme_icon', { isDark: isDarkMode }).catch(() => { });
    }, [isDarkMode]);

    // Skip Sign In if already logged in (but onboarding not complete)
    useEffect(() => {
        // Wait briefly for auth state to be sure
        const timer = setTimeout(() => {
            if (currentStep === 1 && auth.currentUser) {
                console.log("User already logged in, skipping sign in step...");
                handleNext();
            }
        }, 1000);
        return () => clearTimeout(timer);
    }, [currentStep]);

    return (
        <div
            data-tauri-drag-region
            className={`absolute inset-0 z-[2000] flex items-center justify-center transition-colors duration-500 rounded-[32px] overflow-hidden fade-in border-2 ${isDarkMode
                ? 'bg-[#050505] border-white/10'
                : 'bg-[#F5F5F3] border-black/10'
                }`}
            onMouseDown={handleMouseDown}
        >
            {/* Background Layer */}
            <div
                className={`absolute inset-0 bg-cover bg-center pointer-events-none transition-opacity duration-500 ${isDarkMode ? 'opacity-20 mix-blend-overlay' : 'opacity-10 mix-blend-overlay'
                    }`}
                style={{ backgroundImage: desktopBackground, filter: 'blur(40px) saturate(150%)' }}
            />

            <div className={`absolute inset-0 pointer-events-none ${isDarkMode
                ? 'bg-gradient-to-br from-black/40 via-transparent to-black/60'
                : 'bg-gradient-to-br from-white/40 via-transparent to-white/20'
                }`}></div>

            {/* Logo Reveal Splash Screen */}
            {currentStep === 0 && (
                <div
                    className="absolute inset-0 z-[3000] flex flex-col items-center justify-center bg-black overflow-hidden"
                    onMouseDown={handleMouseDown}
                >
                    <div className="relative animate-reveal">
                        <div className="flex items-center justify-center p-10">
                            <Logo size={180} isDarkMode={true} className="animate-logo-float" />
                        </div>
                    </div>
                    <div className="mt-12 flex flex-col items-center">
                        <div className="overflow-hidden h-14 flex items-center justify-center">
                            <h1 className="text-4xl font-medium tracking-[0.15em] text-white uppercase animate-text-reveal">
                                Venscribe
                            </h1>
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-400 mt-4 animate-fade-in delay-1000">
                            Local Intelligence
                        </p>
                    </div>
                </div>
            )}

            <div
                className={`absolute inset-0 flex transition-all duration-500 ${isDarkMode ? 'bg-[#050505]/95' : 'bg-white/95'}`}
                onMouseDown={handleMouseDown}
            >
                <GlassCard
                    className={`w-full h-full relative overflow-hidden shadow-none border-0 rounded-[32px] flex flex-col transition-opacity duration-500 ease-in-out glass-panel ${isTransitioning ? 'opacity-0' : 'opacity-100'}`}
                    hoverEffect={false}
                    onMouseDown={handleMouseDown}
                >
                    {/* Back Button & Window Controls */}
                    <div className="absolute top-6 left-8 z-[110]">
                        {currentStep > 1 && currentStep < totalSteps && (
                            <button
                                onClick={handleBack}
                                data-tauri-no-drag
                                className={`p-2 rounded-full transition-colors flex items-center gap-2 ${isDarkMode
                                    ? 'hover:bg-white/10 text-zinc-400 hover:text-white'
                                    : 'hover:bg-black/5 text-zinc-600 hover:text-black'
                                    }`}
                                title="Back"
                            >
                                <ArrowLeft size={18} />
                                <span className="text-[10px] font-semibold uppercase tracking-widest pt-0.5">Back</span>
                            </button>
                        )}
                    </div>

                    <div className="absolute top-6 right-8 flex items-center gap-3 z-[110]">
                        <button
                            onClick={handleMinimize}
                            data-tauri-no-drag
                            className={`p-2 rounded-full transition-colors ${isDarkMode
                                ? 'hover:bg-white/10 text-zinc-400 hover:text-white'
                                : 'hover:bg-black/5 text-zinc-600 hover:text-black'
                                }`}
                            title="Minimize"
                        >
                            <Minus size={18} />
                        </button>
                        <button
                            onClick={handleClose}
                            data-tauri-no-drag
                            className={`p-2 rounded-full transition-colors ${isDarkMode
                                ? 'hover:bg-red-500/20 text-zinc-400 hover:text-red-500'
                                : 'hover:bg-red-500/10 text-zinc-600 hover:text-red-600'
                                }`}
                            title="Close"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Progress Bar - Only show during steps */}
                    {currentStep > 0 && currentStep < totalSteps && (
                        <div className="absolute top-16 left-12 right-12 h-[2px] z-50 overflow-hidden pointer-events-none rounded-full bg-white/5">
                            <div
                                className="h-full bg-gradient-to-r from-[#FF4B1F] to-[#FF9068] transition-all duration-700 ease-in-out shadow-[0_0_10px_rgba(255,75,31,0.5)] rounded-full"
                                style={{ width: `${((currentStep) / (totalSteps - 1)) * 100}%` }}
                            />
                        </div>
                    )}

                    <div className="flex-1 flex flex-col items-center justify-center p-6 pt-12" onMouseDown={handleMouseDown}>
                        {currentStep === 1 && <StepSignIn onNext={handleNext} isDarkMode={isDarkMode} />}
                        {currentStep === 2 && <StepPermissions onNext={handleNext} isDarkMode={isDarkMode} />}
                        {currentStep === 3 && <StepEngine onNext={handleNext} />}
                        {/* Remove Segmentation & LocalAI as requested for streamling */}
                        {currentStep === 4 && <StepShortcuts onNext={handleNext} isDarkMode={isDarkMode} />}
                        {currentStep === 5 && <StepWelcome onNext={handleNext} isDarkMode={isDarkMode} />}
                        {/* Step 6 is unused now, but keeping safe logic in handleNext */}
                    </div>
                </GlassCard>
            </div>
        </div>
    );
};

export default Onboarding;
