import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Loader2, Download, ShieldCheck, AlertCircle } from 'lucide-react';
import Logo from '../../../shared_components/Logo';

interface EngineSetupOverlayProps {
    isDarkMode: boolean;
}

interface ProgressStats {
    progress: number;
    downloaded: number;
    total: number;
}

const EngineSetupOverlay: React.FC<EngineSetupOverlayProps> = ({ isDarkMode }) => {
    const [status, setStatus] = useState<'checking' | 'missing' | 'downloading' | 'extracting' | 'ready'>('checking');
    const [progress, setProgress] = useState(0);
    const [speed, setSpeed] = useState<string>("0 KB/s");
    const [error, setError] = useState<string | null>(null);
    const [isExiting, setIsExiting] = useState(false);

    const statsRef = useRef<{ downloaded: number; timestamp: number }>({ downloaded: 0, timestamp: Date.now() });

    useEffect(() => {
        // Initial detection
        invoke<string>('get_engine_status').then(res => {
            setStatus(res as any);
        });

        // Listen for progress
        const unlistenProgress = listen<ProgressStats>('engine-download-progress', (event) => {
            const { progress, downloaded } = event.payload;
            const now = Date.now();
            const timeDiff = (now - statsRef.current.timestamp) / 1000; // seconds

            if (timeDiff > 0.5) { // Calculate speed every 500ms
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
            setStatus('downloading');
            setError(null);
        });

        // Listen for status changes
        const unlistenStatus = listen<string>('engine-status', (event) => {
            setStatus(event.payload as any);
            if (event.payload === 'ready') {
                setIsExiting(true);
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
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

    if (status === 'ready' || status === 'checking') return null;

    return (
        <div className={`w-full h-full flex flex-col items-center justify-center p-8 transition-all duration-700 ${isExiting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}>
            <div className="flex flex-col items-center text-center max-w-sm w-full">
                <div className="mb-8 relative">
                    <div className="absolute inset-0 bg-orange-500/20 blur-3xl rounded-full scale-150 animate-pulse" />
                    <Logo size={80} isDarkMode={isDarkMode} className="relative z-10" />
                </div>

                <h2 className={`text-3xl font-black tracking-tight mb-3 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                    {status === 'missing' && "Initialize Venscribe"}
                    {status === 'downloading' && "Downloading Core"}
                    {status === 'extracting' && "Finalizing"}
                </h2>

                <p className={`text-sm mb-12 leading-relaxed ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                    {status === 'missing' && "Get Venscribe's AI engine (1.8 GB) to enable local, high-performance transcription."}
                    {status === 'downloading' && `Fetching architectural assets... ${progress}%`}
                    {status === 'extracting' && "Extracting local intelligence modules. Almost ready."}
                </p>

                {error && (
                    <div className="mb-8 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start gap-3 animate-shake">
                        <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                        <div className="text-left">
                            <p className="text-xs font-bold text-red-500 uppercase tracking-widest mb-1">Network Error</p>
                            <p className="text-[10px] leading-normal text-red-500/80">{error}</p>
                        </div>
                    </div>
                )}

                {status === 'missing' && (
                    <button
                        onClick={handleStartSetup}
                        className="group relative overflow-hidden flex items-center gap-3 px-10 py-5 rounded-[24px] font-black text-sm transition-all active:scale-95 bg-gradient-to-r from-[#FF4B1F] to-[#FF9068] text-white shadow-xl shadow-orange-500/20 hover:shadow-orange-500/40"
                    >
                        <Download size={18} className="group-hover:translate-y-0.5 transition-transform" />
                        Download Engine
                    </button>
                )}

                {(status === 'downloading' || status === 'extracting') && (
                    <div className="w-full space-y-6">
                        <div className="flex items-center justify-between px-1">
                            <span className="text-[10px] font-black uppercase tracking-widest text-[#FF4B1F]">
                                {status === 'extracting' ? "Installing" : "Network Transfer"}
                            </span>
                            <span className={`text-[10px] font-bold ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                {status === 'downloading' ? speed : "Please wait"}
                            </span>
                        </div>

                        <div className={`h-3 w-full rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                            <div
                                className={`h-full transition-all duration-300 ease-out bg-gradient-to-r from-[#FF4B1F] to-[#FF9068] shadow-[0_0_15px_rgba(255,75,31,0.3)]`}
                                style={{ width: `${status === 'extracting' ? 100 : progress}%` }}
                            />
                        </div>

                        <div className="flex items-center justify-center gap-2">
                            <Loader2 size={12} className="animate-spin text-[#FF4B1F]" />
                            <span className={`text-[9px] font-bold uppercase tracking-[0.2em] ${isDarkMode ? 'text-zinc-600' : 'text-zinc-400'}`}>
                                Engine Setup in Progress
                            </span>
                        </div>
                    </div>
                )}

                <div className="mt-14 flex items-center gap-2 opacity-50 grayscale hover:grayscale-0 transition-all cursor-default">
                    <ShieldCheck size={14} className="text-[#FF4B1F]" />
                    <span className={`text-[9px] font-bold uppercase tracking-widest ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        Verified Secure Integrity
                    </span>
                </div>
            </div>
        </div>
    );
};

export default EngineSetupOverlay;
