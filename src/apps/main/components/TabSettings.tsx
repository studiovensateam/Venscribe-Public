import React, { useState, useEffect } from 'react';
import { Mic, Check, Keyboard, Power, Play, Square, RefreshCw, Zap, ArrowUpCircle } from 'lucide-react';
import { useSystem } from "../../../core/hooks/useSystem";

import { emit, listen } from '@tauri-apps/api/event';
import { getVersion } from '@tauri-apps/api/app';


interface TabSettingsProps {
    isDarkMode: boolean;
    isInjectionEnabled: boolean;
    toggleInjection: () => void;
    globalShortcut: string;
    onShortcutChange: (newShortcut: string) => void;
    modeShortcut: string;
    onModeShortcutChange: (newShortcut: string) => void;
}

const TabSettings: React.FC<TabSettingsProps> = ({ isDarkMode, isInjectionEnabled, toggleInjection, globalShortcut, onShortcutChange, modeShortcut, onModeShortcutChange }) => {
    const { audioDevices, activeDevice, setInputDevice, systemInfo } = useSystem();

    const [appVersion, setAppVersion] = useState('...');
    // Auto-Updater State (Global handled in App.tsx) - 'idle' | 'checking' | 'available' | 'uptodate' | 'error'
    const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'available' | 'uptodate' | 'error'>('idle');

    useEffect(() => {
        getVersion().then(setAppVersion);
    }, []);

    // Listen for global update check results
    useEffect(() => {
        const unlisten = listen<{ found: boolean; error?: string }>('update-check-result', (event) => {
            if (event.payload.error) {
                console.error(event.payload.error);
                setUpdateStatus('error');
                setTimeout(() => setUpdateStatus('idle'), 3000);
            } else if (event.payload.found) {
                setUpdateStatus('available');
            } else {
                setUpdateStatus('uptodate');
                setTimeout(() => setUpdateStatus('idle'), 3000);
            }
        });
        return () => { unlisten.then(f => f()); };
    }, []);

    const handleCheckUpdate = async () => {
        if (updateStatus === 'checking') return;

        // If update is available, clicking again triggers the global check which hopefully launches the overlay
        // or we treat it as a re-check.

        setUpdateStatus('checking');
        try {
            console.log("Triggering global update check...");
            await emit('manual-update-check');
        } catch (error) {
            console.error("Failed to trigger update:", error);
            setUpdateStatus('error');
            setTimeout(() => setUpdateStatus('idle'), 3000);
        }
    };



    // Local test volume
    const [isTesting, setIsTesting] = useState(false);
    const [testVolume, setTestVolume] = useState(0);

    const [isRecordingShortcut, setIsRecordingShortcut] = useState(false);
    const [isRecordingModeShortcut, setIsRecordingModeShortcut] = useState(false);

    useEffect(() => {
        let active = true;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!active || (!isRecordingShortcut && !isRecordingModeShortcut)) return;

            // IGNORE single modifier presses
            const isModifier = ['Control', 'Alt', 'Shift', 'Meta'].includes(e.key);
            if (isModifier) return;

            e.preventDefault();
            e.stopPropagation();

            const keys: string[] = [];

            // Map keys to Tauri-compatible Accelerator names
            if (e.ctrlKey) keys.push('Control');
            if (e.altKey) keys.push('Alt');
            if (e.shiftKey) keys.push('Shift');
            if (e.metaKey) keys.push('CommandOrControl');

            const mainKey = e.key === ' ' ? 'Space' : e.key;

            // Capitalize first letter (e.g., 'k' -> 'K')
            const formattedKey = mainKey.length === 1 ? mainKey.toUpperCase() : mainKey.charAt(0).toUpperCase() + mainKey.slice(1);
            keys.push(formattedKey);

            if (keys.length > 0) {
                const finalShortcut = keys.join('+');
                console.log("New shortcut captured:", finalShortcut);

                if (isRecordingShortcut) {
                    onShortcutChange(finalShortcut);
                    setIsRecordingShortcut(false);
                } else if (isRecordingModeShortcut) {
                    onModeShortcutChange(finalShortcut);
                    setIsRecordingModeShortcut(false);
                }
            }
        };

        if (isRecordingShortcut || isRecordingModeShortcut) {
            // Slight delay to prevent capturing the Space/Enter key that clicked the "Change" button
            const timer = setTimeout(() => {
                if (active) window.addEventListener('keydown', handleKeyDown, true);
            }, 200);

            return () => {
                active = false;
                clearTimeout(timer);
                window.removeEventListener('keydown', handleKeyDown, true);
            };
        }
    }, [isRecordingShortcut, isRecordingModeShortcut, onShortcutChange, onModeShortcutChange]);

    useEffect(() => {
        if (systemInfo?.active_device_id !== undefined && activeDevice === null) {
            setInputDevice(systemInfo.active_device_id);
        }
    }, [systemInfo, activeDevice]);

    useEffect(() => {
        let audioContext: AudioContext | null = null;
        let analyser: AnalyserNode | null = null;
        let stream: MediaStream | null = null;
        let animationFrame: number;

        if (isTesting) {
            const startTesting = async () => {
                try {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
                    analyser = audioContext.createAnalyser();
                    const source = audioContext.createMediaStreamSource(stream);
                    analyser.fftSize = 256;
                    source.connect(analyser);

                    const bufferLength = analyser.frequencyBinCount;
                    const dataArray = new Uint8Array(bufferLength);

                    const update = () => {
                        analyser!.getByteFrequencyData(dataArray);
                        let sum = 0;
                        for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
                        const average = sum / bufferLength;
                        setTestVolume(average);
                        animationFrame = requestAnimationFrame(update);
                    };
                    update();
                } catch (err) {
                    console.error('Error accessing microphone:', err);
                    setIsTesting(false);
                }
            };
            startTesting();
        } else {
            setTestVolume(0);
        }

        return () => {
            if (stream) stream.getTracks().forEach(t => t.stop());
            if (audioContext) audioContext.close();
            if (animationFrame) cancelAnimationFrame(animationFrame);
        };
    }, [isTesting]);

    // Combine volumes for the visualizer - ONLY show when testing
    const displayVolume = isTesting ? testVolume * 1.5 : 0;
    const normalizedVolume = Math.min(100, Math.max(0, displayVolume));

    return (
        <div className="h-full overflow-y-auto px-6 py-4 space-y-8 pb-12 custom-scrollbar" role="tabpanel" id="panel-SETTINGS">

            {/* Standardized Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-6 border-b border-white/5">
                <div className="space-y-1">
                    <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        System <span className="text-[#FF4B1F]">Settings</span>
                    </h2>
                    <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                        Configure your audio hardware and engine updates.
                    </p>
                </div>
            </div>

            {/* Audio Input Section */}
            <section aria-labelledby="audio-input-heading">
                <h3 id="audio-input-heading" className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors flex items-center gap-3 ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    Audio Input
                </h3>
                <div className={`p-4 rounded-xl border relative overflow-hidden ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    <div className="flex items-center gap-3 mb-6">
                        <Mic size={20} className={`shrink-0 ${isDarkMode ? 'text-[#FF4B1F]' : 'text-[#FF4B1F]'}`} aria-hidden="true" />
                        <div className="flex-1 min-w-0">
                            <label htmlFor="audio-device-select" className="sr-only">Select Microphone</label>
                            <select
                                id="audio-device-select"
                                value={activeDevice || ""}
                                onChange={(e) => setInputDevice(Number(e.target.value))}
                                className={`w-full bg-transparent outline-none cursor-pointer font-medium truncate focus:ring-2 focus:ring-[#FF4B1F] rounded ${isDarkMode ? 'text-white' : 'text-zinc-900'
                                    }`}>
                                {audioDevices?.map(d => (
                                    <option key={d.id} value={d.id} className={isDarkMode ? "bg-[#1A1A1A] text-zinc-100" : "text-zinc-900"}>{d.name}</option>
                                ))}
                            </select>
                        </div>
                        <button
                            onClick={() => setIsTesting(!isTesting)}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isTesting
                                ? 'bg-red-500/20 text-red-500 border border-red-500/30'
                                : isDarkMode ? 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white border border-white/5' : 'bg-black/5 text-zinc-800 hover:bg-black/10 hover:text-zinc-900 border border-black/5'
                                }`}
                        >
                            {isTesting ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                            {isTesting ? 'Stop Test' : 'Test Audio'}
                        </button>
                    </div>

                    {/* Linear Visualizer */}
                    <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                            <span>Input Level</span>
                            <span>{Math.round(normalizedVolume)}%</span>
                        </div>
                        <div className={`h-2 w-full rounded-full overflow-hidden relative ${isDarkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                            {/* Background segments for a "pro" look */}
                            <div className="absolute inset-0 flex justify-between px-0.5 pointer-events-none opacity-20">
                                {[...Array(20)].map((_, i) => (
                                    <div key={i} className={`w-px h-full ${isDarkMode ? 'bg-white' : 'bg-black'}`} />
                                ))}
                            </div>

                            {/* The active volume bar */}
                            <div
                                className="h-full bg-gradient-to-r from-[#FF4B1F] via-[#FF4B1F] to-orange-400 transition-all duration-75 ease-out shadow-[0_0_15px_rgba(255,75,31,0.5)]"
                                style={{ width: `${normalizedVolume}%` }}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Updates Section */}
            <section aria-labelledby="updates-heading">
                <h3 id="updates-heading" className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    Software Intelligence
                </h3>
                <div className={`p-4 rounded-xl border transition-all duration-200 relative overflow-hidden ${isDarkMode
                    ? 'bg-[#1A1A1A] border-white/5'
                    : 'bg-[#EEEDEB] border-black/10'
                    }`}>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isDarkMode
                                ? 'bg-white/5 text-[#FF4B1F]'
                                : 'bg-[#FF4B1F]/10 text-[#FF4B1F]'
                                }`}>
                                <ArrowUpCircle size={20} className={updateStatus === 'checking' ? 'animate-bounce' : ''} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h4 className={`text-sm font-semibold tracking-tight ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                        Venscribe Engine
                                    </h4>
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${isDarkMode ? 'bg-white/5 text-zinc-500 border-white/5' : 'bg-black/5 text-zinc-500 border-black/5'
                                        }`}>
                                        v{appVersion}
                                    </span>
                                </div>
                                <p className={`text-[10px] font-medium transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                                    {updateStatus === 'checking'
                                        ? 'Verifying system integrity...'
                                        : updateStatus === 'available'
                                            ? 'A performance boost is available.'
                                            : 'Everything is up to date.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleCheckUpdate}
                                disabled={updateStatus === 'checking' || updateStatus === 'uptodate'}
                                className={`
                                    h-10 px-4 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200
                                    flex items-center gap-2 border
                                    ${updateStatus === 'checking' || updateStatus === 'uptodate'
                                        ? 'cursor-not-allowed opacity-50'
                                        : 'hover:scale-[1.02] active:scale-[0.98]'
                                    }
                                    ${updateStatus === 'available'
                                        ? 'bg-[#FF4B1F] text-white border-[#FF4B1F]'
                                        : isDarkMode
                                            ? 'bg-white/5 text-white border-white/10 hover:bg-white/10'
                                            : 'bg-zinc-900 text-white border-black/10 hover:bg-zinc-800'
                                    }
                                    ${updateStatus === 'uptodate' ? (isDarkMode ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-green-50 text-green-600 border-green-200') : ''}
                                `}
                            >
                                {updateStatus === 'checking' ? (
                                    <>
                                        <RefreshCw size={14} className="animate-spin" />
                                        <span>Checking</span>
                                    </>
                                ) : updateStatus === 'available' ? (
                                    <>
                                        <Zap size={14} className="fill-current" />
                                        <span>Update Engine</span>
                                    </>
                                ) : updateStatus === 'uptodate' ? (
                                    <>
                                        <Check size={14} strokeWidth={3} />
                                        <span>Optimized</span>
                                    </>
                                ) : (
                                    <>
                                        <RefreshCw size={14} className="transition-transform duration-500" />
                                        <span>Refresh System</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </section>


            {/* Auto-Type Section */}
            <section aria-labelledby="auto-type-heading">
                <h3 id="auto-type-heading" className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    System Integration
                </h3>
                <div className={`p-4 rounded-xl border flex items-center justify-between ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    <div className="flex items-center gap-3">
                        <Power size={20} className={isInjectionEnabled ? 'text-green-500' : 'text-zinc-500'} />
                        <div>
                            <h4 className={`font-semibold text-sm ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Auto-Type</h4>
                            <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-zinc-500' : 'text-zinc-600'}`}>Inject text into active applications</p>
                        </div>
                    </div>
                    <button
                        onClick={toggleInjection}
                        className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ${isInjectionEnabled ? 'bg-green-500' : 'bg-zinc-700'}`}
                    >
                        <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-300 ${isInjectionEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                </div>
            </section>



            {/* Shortcuts Section */}
            <section aria-labelledby="shortcuts-heading">
                <h3 id="shortcuts-heading" className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    Keyboard Shortcuts
                </h3>
                <div className={`rounded-xl border divide-y ${isDarkMode ? 'bg-[#1A1A1A] border-white/5 divide-white/5' : 'bg-[#EEEDEB] border-black/10 divide-black/10'
                    }`}>
                    <div className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3">
                            <Keyboard size={16} className={isDarkMode ? 'text-zinc-600' : 'text-zinc-700'} aria-hidden="true" />
                            <span className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-300' : 'text-zinc-900'}`}>Start / Stop Recording</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex gap-1">
                                {globalShortcut.split('+').map((key, i) => (
                                    <kbd key={i} className={`px-2 py-1 rounded text-[10px] font-mono font-bold border shadow-sm ${isDarkMode
                                        ? 'bg-black/50 text-zinc-400 border-white/10'
                                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                                        }`}>
                                        {key === 'Control' ? 'Ctrl' : key === 'CommandOrControl' ? 'Cmd' : key}
                                    </kbd>
                                ))}
                            </div>
                            <button
                                onClick={() => setIsRecordingShortcut(true)}
                                className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all ${isRecordingShortcut
                                    ? 'bg-[#FF4B1F] border-[#FF4B1F] text-white animate-pulse'
                                    : isDarkMode
                                        ? 'border-white/10 text-zinc-400 hover:bg-white/5 hover:text-white'
                                        : 'border-black/10 text-zinc-600 hover:bg-black/5 hover:text-black'
                                    }`}
                            >
                                {isRecordingShortcut ? 'Recording...' : 'Change'}
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3">
                            <Keyboard size={16} className={isDarkMode ? 'text-zinc-600' : 'text-zinc-700'} aria-hidden="true" />
                            <span className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-300' : 'text-zinc-900'}`}>Switch Mode (Dictation ↔ Transcription)</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex gap-1">
                                {modeShortcut ? modeShortcut.split('+').map((key, i) => (
                                    <kbd key={i} className={`px-2 py-1 rounded text-[10px] font-mono font-bold border shadow-sm ${isDarkMode
                                        ? 'bg-black/50 text-zinc-400 border-white/10'
                                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                                        }`}>
                                        {key === 'Control' ? 'Ctrl' : key === 'CommandOrControl' ? 'Cmd' : key}
                                    </kbd>
                                )) : (
                                    <span className={`text-[10px] font-medium ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>None</span>
                                )}
                            </div>
                            <button
                                onClick={() => setIsRecordingModeShortcut(true)}
                                className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all ${isRecordingModeShortcut
                                    ? 'bg-[#FF4B1F] border-[#FF4B1F] text-white animate-pulse'
                                    : isDarkMode
                                        ? 'border-white/10 text-zinc-400 hover:bg-white/5 hover:text-white'
                                        : 'border-black/10 text-zinc-600 hover:bg-black/5 hover:text-black'
                                    }`}
                            >
                                {isRecordingModeShortcut ? 'Recording...' : 'Change'}
                            </button>
                        </div>
                    </div>
                </div>
                {(isRecordingShortcut || isRecordingModeShortcut) && (
                    <p className="mt-2 text-[10px] font-bold text-[#FF4B1F] uppercase tracking-[0.2em] animate-fade-in px-2">
                        Press any key combination to set your new shortcut...
                    </p>
                )}
            </section>

        </div>
    );
};

export default TabSettings;