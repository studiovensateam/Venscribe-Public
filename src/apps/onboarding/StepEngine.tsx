
import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Download, Check, AlertCircle, ArrowRight, Loader2, ShieldCheck, RefreshCw } from 'lucide-react';

interface StepProps {
    onNext: () => void;
}

interface ProgressStats {
    progress: number;
    downloaded: number;
    total: number;
}

const StepEngine: React.FC<StepProps> = ({ onNext }) => {
    const [status, setStatus] = useState<'checking' | 'missing' | 'downloading' | 'extracting' | 'ready'>('checking');
    const [progress, setProgress] = useState(0);
    const [speed, setSpeed] = useState<string>("0 KB/s");
    const [error, setError] = useState<string | null>(null);

    const statsRef = useRef<{ downloaded: number; timestamp: number }>({ downloaded: 0, timestamp: Date.now() });

    // Check status on mount
    useEffect(() => {
        invoke<string>('get_engine_status').then(res => {
            console.log("Engine Status:", res);
            setStatus(res as any);
        });

        const unlistenProgress = listen<ProgressStats>('engine-download-progress', (event) => {
            const { progress, downloaded } = event.payload;
            const now = Date.now();
            const timeDiff = (now - statsRef.current.timestamp) / 1000;

            if (timeDiff > 0.5) {
                const byteDiff = downloaded - statsRef.current.downloaded;
                const speedBps = byteDiff / timeDiff;

                if (speedBps > 1024 * 1024) {
                    setSpeed(`${(speedBps / (1024 * 1024)).toFixed(1)} MB/s`);
                } else {
                    setSpeed(`${(speedBps / 1024).toFixed(0)} KB/s`);
                }
                statsRef.current = { downloaded, timestamp: now };
            }
            setProgress(progress);
        });

        const unlistenStatus = listen<string>('engine-status', (event) => {
            const newStatus = event.payload as any;
            setStatus(newStatus);
            if (newStatus === 'ready') {
                console.log("Engine extracted, starting backend...");
                invoke('start_backend').catch(e => console.error("Auto-start backend failed:", e));
            }
        });

        return () => {
            unlistenProgress.then(f => f());
            unlistenStatus.then(f => f());
        };
    }, []);

    const handleStartSetup = () => {
        setStatus('downloading');
        setError(null);
        statsRef.current = { downloaded: 0, timestamp: Date.now() };

        // v10.5.5 is missing the engine asset, so we point specifically to v10.5.3
        const ENGINE_ZIP_URL = "https://github.com/studiovensateam/Venscribe-Public/releases/download/v10.5.3/venscribe-engine.zip";

        invoke('start_engine_setup', { url: ENGINE_ZIP_URL }).catch(err => {
            console.error(err);
            setError(err.toString());
            setStatus('missing');
        });
    };

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up text-center">
            <header className="mb-8 flex flex-col items-center">
                <div className={`mb-6 w-20 h-20 rounded-full flex items-center justify-center relative transition-all duration-700 ${status === 'downloading' || status === 'extracting' ? 'bg-[#FF4B1F] scale-110 shadow-[0_0_50px_rgba(255,75,31,0.3)]' : 'bg-white/5 border border-white/10'}`}>
                    {status === 'ready' ? (
                        <Check size={28} className="text-[#FF4B1F]" />
                    ) : (
                        <Download size={28} className={`transition-all duration-500 ${status === 'downloading' ? 'text-white' : 'text-zinc-500'}`} />
                    )}

                    {status === 'ready' && (
                        <div className="absolute -top-1 -right-1 bg-[#FF4B1F] text-white p-2 rounded-full shadow-2xl border-[3px] border-black animate-reveal">
                            <Check size={14} strokeWidth={3} />
                        </div>
                    )}
                </div>

                <div className="space-y-4">
                    <h2 className="text-h2 text-white">Engine Setup</h2>
                    <p className="text-label-sm">High-Performance Local AI</p>
                </div>
            </header>

            <div className="w-full max-w-sm space-y-8 min-h-[200px] flex flex-col items-center">

                {/* STATE: CHECKING or MISSING */}
                {(status === 'checking' || (status === 'missing' && !error)) && (
                    <div className="text-center space-y-8 animate-reveal w-full">
                        {status === 'checking' ? (
                            <div className="space-y-4">
                                <Loader2 className="w-8 h-8 animate-spin text-zinc-500 mx-auto" />
                                <p className="text-sm font-medium text-zinc-400">Checking local engine...</p>
                            </div>
                        ) : (
                            <>
                                <p className="text-sm font-medium text-zinc-400 leading-relaxed px-4">
                                    Venscribe runs entirely offline. We need to download the AI engine (1.8 GB).
                                </p>
                                <button
                                    onClick={handleStartSetup}
                                    className="w-full h-14 bg-zinc-900 border border-white/10 text-white rounded-full text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-zinc-800 transition-all flex items-center justify-center gap-3 shadow-lg hover:shadow-xl"
                                >
                                    <Download size={14} /> Download Engine
                                </button>
                            </>
                        )}
                    </div>
                )}

                {/* STATE: DOWNLOADING or EXTRACTING */}
                {(status === 'downloading' || status === 'extracting') && (
                    <div className="w-full space-y-4 animate-reveal">
                        <div className="w-full glass-panel rounded-[32px] border border-white/5 shadow-2xl relative p-6 space-y-6">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FF4B1F]">
                                    {status === 'extracting' ? "Installing" : "Downloading"}
                                </span>
                                <span className="text-[10px] font-bold text-zinc-500">
                                    {status === 'extracting' ? 'Finalizing...' : speed}
                                </span>
                            </div>

                            <div className="h-2 w-full rounded-full overflow-hidden bg-white/5">
                                <div
                                    className="h-full transition-all duration-300 ease-out bg-gradient-to-r from-[#FF4B1F] to-[#FF9068] shadow-[0_0_15px_rgba(255,75,31,0.3)]"
                                    style={{ width: `${status === 'extracting' ? 100 : progress}%` }}
                                />
                            </div>

                            <p className="text-xs text-center text-zinc-400 font-medium">
                                {status === 'extracting'
                                    ? "Extracting intelligence modules..."
                                    : `Fetching architectural assets... ${progress}%`}
                            </p>
                        </div>
                    </div>
                )}

                {/* STATE: READY */}
                {status === 'ready' && (
                    <div className="w-full space-y-8 animate-reveal">
                        <div className="p-6 bg-white/5 border border-white/10 rounded-[32px] flex flex-col items-center gap-4">
                            <ShieldCheck size={32} className="text-[#FF4B1F]" />
                            <div className="text-center">
                                <h3 className="text-sm font-bold text-white mb-1">Engine Ready</h3>
                                <p className="text-xs text-zinc-400">Verified Secure Integrity</p>
                            </div>
                        </div>

                        {/* Refined CTA (Circle-in-Pill) */}
                        <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl focus-within:border-[#FF4B1F]/50 transition-all duration-500 items-center justify-between pl-8 animate-fade-in-up">
                            <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-400">Continue Setup</span>
                            <button
                                onClick={onNext}
                                className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg group"
                            >
                                <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                            </button>
                        </div>
                    </div>
                )}

                {/* STATE: ERROR */}
                {error && (
                    <div className="text-center space-y-6 animate-shake w-full">
                        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                            <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                            <div className="text-left">
                                <p className="text-xs font-bold text-red-500 uppercase tracking-widest mb-1">Installation Failed</p>
                                <p className="text-[10px] leading-normal text-red-500/80">{error}</p>
                            </div>
                        </div>
                        <button
                            onClick={handleStartSetup}
                            className="w-full h-14 bg-zinc-900 border border-white/10 text-white rounded-full text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-zinc-800 transition-all flex items-center justify-center gap-3"
                        >
                            <RefreshCw size={14} /> Retry
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StepEngine;
