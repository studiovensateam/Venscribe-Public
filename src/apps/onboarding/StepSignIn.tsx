
import React, { useState } from 'react';
import { Mail, ArrowRight, Loader2 } from 'lucide-react';
import {
    GoogleAuthProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword
} from "firebase/auth";
import { db, auth } from "../../core/firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";
import Logo from '../../shared_components/Logo';
import googleIcon from '../../assets/google-icon.svg';

interface StepProps {
    onNext: () => void;
    isDarkMode: boolean;
}

const StepSignIn: React.FC<StepProps> = ({ onNext, isDarkMode: _isDarkMode }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isEmailMode, setIsEmailMode] = useState(false);
    // Force refresh for CSS
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSignUp, setIsSignUp] = useState(false);

    const createUserRecord = async (user: any) => {
        try {
            const userRef = doc(db, "users", user.uid);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) {
                await setDoc(userRef, {
                    email: user.email,
                    displayName: user.displayName || user.email?.split('@')[0] || 'User',
                    photoURL: user.photoURL || null,
                    createdAt: new Date().toISOString(),
                    plan: 'free',
                    credits: 0 // Optional: initialize credits if needed
                });

            }
        } catch (err) {
            console.error("BUG-002: Failed to sync user to Firestore:", err);
            // Non-blocking error? Or should we block? 
            // For now, log it. The app might work but pro features won't.
        }
    };

    const handleSocialLogin = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);
            // BUG-002 FIX: Sync to Firestore
            await createUserRecord(result.user);

            // Auth state listener in main.tsx or Onboarding.tsx should handle redirect
            // But we can also manually trigger next
            onNext();
        } catch (err: any) {
            console.error("Social login failed:", err);
            setError(err.message || "Login failed");
        } finally {
            setIsLoading(false);
        }
    };

    const handleEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            let userCredential;
            if (isSignUp) {
                userCredential = await createUserWithEmailAndPassword(auth, email, password);
                // BUG-002 FIX: Sync to Firestore on Sign Up
                await createUserRecord(userCredential.user);
            } else {
                userCredential = await signInWithEmailAndPassword(auth, email, password);
                // Optional: Sync on sign in too just in case?
                // await createUserRecord(userCredential.user); 
            }
            onNext();
        } catch (err: any) {
            console.error("Email login failed:", err);
            if (err.code === 'auth/email-already-in-use') {
                setError("That email is already used. Try signing in instead.");
            } else if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
                setError("Invalid credentials.");
            } else {
                setError(err.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up text-center">
            <header className="mb-8 flex flex-col items-center">
                <div className="mb-6 relative">
                    <div className="flex items-center justify-center p-4">
                        <Logo size={80} isDarkMode={true} />
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-h2 text-gray-900 dark:text-white leading-none">
                        Welcome to <span className="text-[#FF4B1F]">Venscribe</span>
                    </h2>
                    <p className="text-label-sm">
                        {isEmailMode ? (isSignUp ? "Create new account" : "Sign in to continue") : "Select a method below to continue"}
                    </p>
                </div>
            </header>

            <div className="w-full max-w-sm space-y-4">
                {error && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-500 text-xs text-center">
                        {error}
                    </div>
                )}

                {!isEmailMode ? (
                    <div className="flex flex-col gap-3 animate-reveal">
                        <button
                            onClick={() => handleSocialLogin()}
                            disabled={isLoading}
                            className="w-full h-14 rounded-full border border-white/5 bg-zinc-900/50 hover:bg-zinc-800 hover:border-white/10 transition-all duration-300 flex items-center justify-center gap-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 disabled:opacity-50"
                        >
                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                                <>
                                    <img src={googleIcon} alt="" className="w-4 h-4 opacity-60 group-hover:opacity-100 transition-all" />
                                    Continue with Google
                                </>
                            )}
                        </button>

                        <div className="relative my-4 flex items-center justify-center h-4">
                            <div className="absolute inset-x-0 h-[1px] bg-white/5" />
                            <span className="relative px-6 bg-[#000000] text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-500">Or</span>
                        </div>

                        <button
                            onClick={() => setIsEmailMode(true)}
                            className="w-full h-14 bg-white text-black rounded-full flex items-center justify-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all"
                        >
                            <Mail size={14} strokeWidth={2.5} /> Continue with Email
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleEmailSubmit} className="flex flex-col gap-4 animate-reveal">
                        <div className="flex flex-col gap-2">
                            <div className="flex gap-2 p-1 pl-6 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl focus-within:border-[#FF4B1F]/50 transition-all duration-500 items-center">
                                <input
                                    type="email"
                                    placeholder="name@work.com"
                                    className="w-full h-12 bg-transparent text-sm font-medium focus:outline-none text-white placeholder-zinc-600"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        if (error) setError(null);
                                    }}
                                    autoFocus
                                    required
                                />
                            </div>

                            <div className="flex gap-2 p-1 pl-6 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl focus-within:border-[#FF4B1F]/50 transition-all duration-500 items-center">
                                <input
                                    type="password"
                                    placeholder="Password"
                                    className="w-full h-12 bg-transparent text-sm font-medium focus:outline-none text-white placeholder-zinc-600"
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        if (error) setError(null);
                                    }}
                                    required
                                />
                                <button
                                    type="submit"
                                    disabled={isLoading || !email || !password}
                                    className="h-10 w-10 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg group mr-1 disabled:opacity-50 disabled:grayscale"
                                >
                                    {isLoading ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />}
                                </button>
                            </div>
                        </div>

                        <div className="text-center space-y-2">
                            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">
                                {isSignUp ? "Creating account..." : "Signing in..."}
                            </span>

                            <button
                                type="button"
                                onClick={() => setIsSignUp(!isSignUp)}
                                className="text-[10px] font-bold uppercase tracking-widest text-[#FF4B1F] hover:text-[#FF4B1F]/80 transition-colors"
                            >
                                {isSignUp ? "Already have an account? Sign In" : "New here? Create Account"}
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsEmailMode(false)}
                            className="text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-500 hover:text-zinc-300 transition-colors mt-2"
                        >
                            Go Back
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default StepSignIn;
