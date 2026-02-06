import React, { useState, useEffect } from 'react';
import { Mic, ArrowUp, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area } from 'recharts';

import { invoke } from '@tauri-apps/api/core';
import { useSystem } from "../../../core/hooks/useSystem";
import { getHealth } from "../../../core/api";

interface TabMainProps {
    isDarkMode: boolean;
    recorder: any;
    transcript: string;
    mode: 'dictation' | 'transcription';
    setMode: (mode: 'dictation' | 'transcription') => void;
    onToggleRecording: () => void;
    backendPort?: number;
}

const TabMain: React.FC<TabMainProps> = ({ isDarkMode, recorder, transcript, mode, setMode, onToggleRecording, backendPort }) => {
    const { currentLanguage } = useSystem();
    const { isRecording, isConnected, volume } = recorder;
    const placeholderText = "Venscribe is ready. Tap to start...";
    const [data, setData] = useState<{ v: number }[]>([]);
    const [activeModel, setActiveModel] = useState<string>("SYNCHRONIZING...");
    const [hwStatus, setHwStatus] = useState<string>("optimal");

    const fetchActiveModel = async () => {
        if (!backendPort) return;
        try {
            const health = await getHealth();
            if (health) {
                // Pipe to Rust log for verification
                invoke('log_message', {
                    level: 'INFO',
                    message: `[TabMain] Health sync. Model: ${health.model}, Status: ${health.status}`
                }).catch(() => { });

                setActiveModel(health.model || "Unknown");
                setHwStatus(health.status || "optimal");
            } else {
                invoke('log_message', { level: 'WARNING', message: '[TabMain] Health returned NULL' }).catch(() => { });
            }
        } catch (err: any) {
            invoke('log_message', { level: 'ERROR', message: `[TabMain] Health fetch failed: ${err.message}` }).catch(() => { });
        }
    };

    useEffect(() => {
        fetchActiveModel();
        // Periodically check in case it changes
        const interval = setInterval(fetchActiveModel, 30000);
        return () => clearInterval(interval);
    }, [backendPort]);

    // Fake waveform data based on real volume
    useEffect(() => {
        if (isRecording) {
            const interval = setInterval(() => {
                setData(prev => {
                    const newData = [...prev, { v: Math.max(5, volume * 2 + Math.random() * 10) }];
                    if (newData.length > 50) newData.shift();
                    return newData;
                });
            }, 50);
            return () => clearInterval(interval);
        } else {
            setData(new Array(50).fill({ v: 5 }));
        }
    }, [isRecording, volume]);

    return (
        <div className="flex flex-col h-full justify-between fade-in max-w-3xl mx-auto w-full" role="tabpanel" id="panel-MAIN">

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-6 border-b border-white/5">
                <div className="space-y-1">
                    <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        Live <span className="text-[#FF4B1F]">Session</span>
                    </h2>
                    <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                        Experience high-performance local transcription. Processes securely on your hardware.
                    </p>
                </div>
            </div>

            {/* HAR-003: Hardware Warning Banner */}
            {hwStatus !== "optimal" && (
                <div className={`mt-4 p-3 rounded-2xl border flex items-center gap-3 animate-pulse ${isDarkMode
                    ? 'bg-amber-950/20 border-amber-500/30 text-amber-200'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}>
                    <AlertTriangle size={18} className="shrink-0" />
                    <div className="text-xs font-medium">
                        {hwStatus === "fallback_cpu" ? (
                            <span><b>Hardware Fallback:</b> No supported NVIDIA GPU detected. Using CPU for transcription (Expect slower performance).</span>
                        ) : (
                            <span><b>Performance Warning:</b> Low VRAM detected. Large models may be unstable.</span>
                        )}
                    </div>
                </div>
            )}

            {/* Center Graph/Visual - Decorative, hidden from screen readers */}
            <div className="flex-1 flex items-center justify-center relative my-4 select-none pointer-events-none" aria-hidden="true">
                {/* Radar/Area Chart Decoration */}
                <div className="w-full max-w-md h-48 relative opacity-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data}>
                            <defs>
                                <linearGradient id="colorV" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#FF4B1F" stopOpacity={0.8} />
                                    <stop offset="95%" stopColor="#FF4B1F" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <Area type="monotone" dataKey="v" stroke="#FF4B1F" fillOpacity={1} fill="url(#colorV)" isAnimationActive={false} />
                        </AreaChart>
                    </ResponsiveContainer>

                    {/* Status Indicator Overlaid in Center */}
                    <div className={`absolute -top-12 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2 rounded-full border transition-all duration-300 backdrop-blur-xl ${isDarkMode
                        ? 'bg-black/90 border-white/5 shadow-2xl'
                        : 'bg-white/90 border-black/5 shadow-xl'}`}>
                        <div className="flex h-2 w-2 relative">
                            {isConnected && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            )}
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${isConnected ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className={`text-[10px] uppercase font-bold tracking-[0.2em] ${isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                                {isConnected ? 'Live' : 'Offline'}
                            </span>
                            <div className={`w-[1px] h-3 ${isDarkMode ? 'bg-white/10' : 'bg-black/10'}`}></div>
                            <span className={`text-[10px] font-mono font-bold uppercase tracking-[0.1em] ${isDarkMode ? 'text-white/90' : 'text-black'}`}>
                                {activeModel.toUpperCase()} ({currentLanguage ? currentLanguage.toUpperCase() : "EN"})
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mode Toggle Slider */}
            <div className="flex items-center justify-center mb-8 w-full">
                <div className={`relative inline-flex p-1 rounded-full border transition-all duration-300 ${isDarkMode
                    ? 'bg-zinc-900/50 border-white/10 backdrop-blur-sm'
                    : 'bg-zinc-100 border-zinc-200'
                    }`}>
                    {/* Slider Background - Precisely sized and positioned */}
                    <div
                        className={`absolute top-1 bottom-1 rounded-full bg-[#FF4B1F] shadow-lg shadow-orange-500/20 transition-transform duration-500 ease-spring`}
                        style={{
                            width: 'calc(50% - 4px)', // Dynamically calculate half width minus padding
                            left: '4px',
                            transform: mode === 'dictation' ? 'translateX(0)' : 'translateX(100%)' // translateX(100%) moves it by its own width
                        }}
                    />

                    <button
                        onClick={() => setMode('dictation')}
                        className={`relative z-10 w-32 sm:w-40 py-2.5 text-xs font-bold uppercase tracking-wide text-center rounded-full transition-colors duration-300 focus:outline-none select-none ${mode === 'dictation' ? 'text-white' : (isDarkMode ? 'text-zinc-500 hover:text-zinc-300' : 'text-zinc-700 hover:text-zinc-900')
                            }`}
                        aria-pressed={mode === 'dictation'}
                    >
                        Dictation
                    </button>
                    <button
                        onClick={() => setMode('transcription')}
                        className={`relative z-10 w-32 sm:w-40 py-2.5 text-xs font-bold uppercase tracking-wide text-center rounded-full transition-colors duration-300 focus:outline-none select-none ${mode === 'transcription' ? 'text-white' : (isDarkMode ? 'text-zinc-500 hover:text-zinc-300' : 'text-zinc-700 hover:text-zinc-900')
                            }`}
                        aria-pressed={mode === 'transcription'}
                    >
                        Transcription
                    </button>
                </div>
            </div>

            {/* The Interaction Pill - Adjusted for Dark/Light Mode */}
            <div className="flex items-center justify-center pb-4 w-full">
                <button
                    onClick={onToggleRecording}
                    disabled={!isConnected}
                    aria-label={isRecording ? "Stop Recording" : "Start Recording"}
                    aria-pressed={isRecording}
                    className={`w-full max-w-lg h-[80px] rounded-[40px] flex items-center justify-between px-6 cursor-pointer transition-all duration-300 group border focus:outline-none focus:ring-4 focus:ring-[#FF4B1F]/30 ${!isConnected ? 'opacity-50 cursor-not-allowed grayscale' : ''
                        } ${isDarkMode
                            ? 'bg-[#1A1A1A] border-white/5 hover:border-white/10'
                            : 'bg-[#EEEDEB] border-black/10 shadow-xl hover:shadow-2xl hover:border-black/20'
                        }`}
                >
                    {/* Left Icon */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isDarkMode
                        ? 'bg-black/40 text-zinc-500 group-hover:text-white'
                        : 'bg-zinc-100 text-zinc-500 group-hover:text-zinc-900'
                        }`}>
                        <Mic size={18} className={isRecording ? 'animate-pulse text-[#FF4B1F]' : ''} aria-hidden="true" />
                    </div>

                    {/* Center Text Area */}
                    <div className="flex-1 px-4 text-center overflow-hidden">
                        <span className={`text-sm font-medium whitespace-nowrap transition-colors ${isDarkMode
                            ? (isRecording ? 'text-white' : 'text-zinc-500')
                            : (isRecording ? 'text-zinc-900' : 'text-zinc-800')
                            }`}>
                            {isRecording ? transcript || "Listening..." : (transcript || placeholderText)}
                        </span>
                    </div>

                    {/* Right Action Button */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isRecording
                        ? 'bg-[#FF4B1F] text-white shadow-[0_0_15px_rgba(255,75,31,0.4)]'
                        : isDarkMode
                            ? 'bg-black/40 text-zinc-400 group-hover:bg-[#FF4B1F] group-hover:text-white'
                            : 'bg-zinc-100 text-zinc-400 group-hover:bg-[#FF4B1F] group-hover:text-white'
                        }`}>
                        {isRecording ? <div className="w-4 h-4 bg-white rounded-sm animate-pulse" /> : <ArrowUp size={20} className="transition-transform duration-300 rotate-45 group-hover:rotate-90" aria-hidden="true" />}
                    </div>
                </button>
            </div>

        </div>
    );
};

export default TabMain;