
import React, { useState } from 'react';
import { Mic, Check, AlertCircle, RefreshCw, ChevronDown, ArrowRight, Loader2 } from 'lucide-react';
import { useMicLevel } from '../../core/hooks/useMicLevel';
import { useSystem } from '../../core/hooks/useSystem';

interface StepProps {
    onNext: () => void;
    isDarkMode: boolean;
}

const StepPermissions: React.FC<StepProps> = ({ onNext }) => {
    const { audioDevices, activeDevice, setInputDevice } = useSystem();
    const [browserDeviceId, setBrowserDeviceId] = useState<string | undefined>(undefined);
    const [browserDevices, setBrowserDevices] = useState<MediaDeviceInfo[]>([]);
    const [permissionStatus, setPermissionStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
    const [isTesting, setIsTesting] = useState(false);
    const [showMenu, setShowMenu] = useState(false);

    const currentLevel = useMicLevel(isTesting ? (browserDeviceId || 'default') : undefined);

    const handleRequestPermission = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (stream) {
                setPermissionStatus('granted');
                // Enumerate devices immediately after permission
                const allDevices = await navigator.mediaDevices.enumerateDevices();
                setBrowserDevices(allDevices.filter(d => d.kind === 'audioinput'));
                stream.getTracks().forEach(track => track.stop());
                setIsTesting(true);
            }
        } catch (err) {
            console.error("Permission denied:", err);
            setPermissionStatus('denied');
        }
    };

    const handleSelectDevice = async (backendId: number, name: string) => {
        console.log("Selecting device:", backendId, name);
        await setInputDevice(backendId);
        // Try to fuzzy match with browser device for visualization
        const match = browserDevices.find(d =>
            d.label.toLowerCase().includes(name.toLowerCase()) ||
            name.toLowerCase().includes(d.label.toLowerCase())
        );
        if (match) {
            console.log("Matched browser device:", match.deviceId);
            setBrowserDeviceId(match.deviceId);
        } else {
            console.log("No browser device match found, using default");
            setBrowserDeviceId('default');
        }
        setShowMenu(false);
    };

    // Auto-request permission on mount
    React.useEffect(() => {
        if (permissionStatus === 'idle') {
            handleRequestPermission();
        }
    }, []);

    // Auto-select first device if none active
    React.useEffect(() => {
        if (audioDevices?.length > 0 && permissionStatus === 'granted' && !activeDevice) {
            console.log("Auto-selecting first device:", audioDevices[0]);
            handleSelectDevice(audioDevices[0].id, audioDevices[0].name);
        }
    }, [audioDevices, permissionStatus, activeDevice]);

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up text-center">
            <header className="mb-8 flex flex-col items-center">
                <div className={`mb-6 w-20 h-20 rounded-full flex items-center justify-center relative transition-all duration-700 ${isTesting ? 'bg-[#FF4B1F] scale-110 shadow-[0_0_50px_rgba(255,75,31,0.3)]' : 'bg-white/5 border border-white/10'}`}>
                    <Mic size={28} className={`transition-all duration-500 ${isTesting ? 'text-white' : 'text-zinc-500'}`} />
                    {permissionStatus === 'granted' && (
                        <div className="absolute -top-1 -right-1 bg-[#FF4B1F] text-white p-2 rounded-full shadow-2xl border-[3px] border-black animate-reveal">
                            <Check size={14} strokeWidth={3} />
                        </div>
                    )}
                </div>

                <div className="space-y-4">
                    <h2 className="text-h2 text-white">Microphone Access</h2>
                    <p className="text-label-sm">Local Voice Processing</p>
                </div>
            </header>

            <div className="w-full max-w-sm space-y-8 min-h-[200px] flex flex-col items-center">
                {permissionStatus === 'idle' && (
                    <div className="text-center space-y-12 animate-reveal">
                        <Loader2 className="w-8 h-8 animate-spin text-zinc-500 mx-auto" />
                        <p className="text-sm font-medium text-zinc-400 leading-relaxed px-6">
                            Waiting for microphone permission...
                        </p>
                    </div>
                )}

                {permissionStatus === 'granted' && (
                    <div className="w-full space-y-4 animate-reveal">
                        {/* Unified Input Panel */}
                        <div className="w-full glass-panel rounded-[32px] border border-white/5 shadow-2xl relative">
                            {/* Amplitude Indicator */}
                            <div className="p-6 border-b border-white/5 flex items-center justify-between">
                                <span className="text-label-sm !text-zinc-500">Input Amplitude</span>
                                <div className="flex items-center gap-1.5 h-6">
                                    {[...Array(6)].map((_, i) => (
                                        <div
                                            key={i}
                                            className={`w-1 rounded-full transition-all duration-100 ${currentLevel > (i * 15) ? 'bg-[#FF4B1F] h-6' : 'bg-white/10 h-2'
                                                }`}
                                        />
                                    ))}
                                </div>
                            </div>

                            {/* Source Selection Toggle */}
                            <div className="relative group">
                                <button
                                    onClick={() => setShowMenu(!showMenu)}
                                    className="w-full p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors rounded-b-[32px]"
                                >
                                    <div className="flex flex-col items-start gap-1">
                                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">Selected Source</span>
                                        <span className="text-sm font-medium text-white truncate max-w-[240px]">
                                            {audioDevices.find(d => d.id === activeDevice)?.name || "Default Input"}
                                        </span>
                                    </div>
                                    <div className="p-2 rounded-full bg-white/5 text-zinc-500 group-hover:text-zinc-300 transition-all">
                                        <ChevronDown size={14} className={`transition-transform duration-300 ${showMenu ? 'rotate-180' : ''}`} />
                                    </div>
                                </button>

                                {showMenu && (
                                    <div className="absolute bottom-full left-0 w-full mb-2 bg-[#0a0a0a]/90 backdrop-blur-2xl border border-white/10 rounded-[24px] shadow-2xl overflow-hidden z-[100] animate-reveal">
                                        <div className="max-h-52 overflow-y-auto custom-scrollbar p-2">
                                            {audioDevices?.map((device) => (
                                                <button
                                                    key={device.id}
                                                    onClick={() => handleSelectDevice(device.id, device.name)}
                                                    className={`w-full p-4 text-left rounded-xl transition-all flex flex-col gap-1 ${activeDevice === device.id
                                                        ? 'bg-[#FF4B1F] text-white'
                                                        : 'hover:bg-white/5 text-zinc-400'
                                                        }`}
                                                >
                                                    <span className="text-sm font-medium">{device.name}</span>
                                                    <span className={`text-[9px] font-bold uppercase tracking-[0.1em] opacity-60`}>ID: {device.id}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Refined CTA (Circle-in-Pill) */}
                        <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl focus-within:border-[#FF4B1F]/50 transition-all duration-500 items-center justify-between pl-8">
                            <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-400">Continue Setup</span>
                            <button
                                onClick={onNext}
                                className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg"
                            >
                                <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                            </button>
                        </div>
                    </div>
                )}

                {permissionStatus === 'denied' && (
                    <div className="text-center space-y-8 animate-reveal">
                        <div className="flex flex-col items-center gap-4 text-rose-500">
                            <AlertCircle size={40} strokeWidth={1.5} />
                            <span className="text-label-sm !text-rose-500">Access Denied</span>
                        </div>
                        <div className="space-y-4 px-4 text-left">
                            <p className="text-xs text-zinc-400 font-medium leading-relaxed">
                                Microphone access was blocked. Venscribe cannot function without it.
                            </p>
                            <div className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-3">
                                <h4 className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">How to Fix:</h4>
                                <ul className="text-[11px] text-zinc-300 space-y-2 list-disc pl-4">
                                    <li>Click the <b>lock icon</b> in the address bar.</li>
                                    <li>Toggle <b>Microphone</b> to ON.</li>
                                    <li>Reload the application.</li>
                                </ul>
                            </div>
                        </div>
                        <button
                            onClick={() => window.location.reload()}
                            className="w-full h-14 bg-zinc-900 border border-white/10 text-white rounded-full text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-zinc-800 transition-all flex items-center justify-center gap-3"
                        >
                            <RefreshCw size={14} /> Reload App
                        </button>
                        <button
                            onClick={handleRequestPermission}
                            className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest hover:text-white transition-colors"
                        >
                            Try Again
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StepPermissions;
