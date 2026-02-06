
import React, { useState, useEffect, useCallback } from 'react';
import { Plus, ArrowRight, Settings2, RotateCcw } from 'lucide-react';

interface StepProps {
    onNext: () => void;
    isDarkMode: boolean;
}

const StepShortcuts: React.FC<StepProps> = ({ onNext }) => {
    const [shortcut, setShortcut] = useState(['Ctrl', 'Space']);
    const [isRecording, setIsRecording] = useState(false);
    const [lastAction, setLastAction] = useState<'idle' | 'success' | 'reset'>('idle');

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (!isRecording) return;
        e.preventDefault();

        const keys = [];
        if (e.ctrlKey) keys.push('Ctrl');
        if (e.altKey) keys.push('Alt');
        if (e.shiftKey) keys.push('Shift');
        if (e.metaKey) keys.push('Cmd');

        const mainKey = e.key === ' ' ? 'Space' : e.key;
        if (!['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
            keys.push(mainKey.charAt(0).toUpperCase() + mainKey.slice(1));
            setShortcut(keys);
            setIsRecording(false);
            setLastAction('success');
            setTimeout(() => setLastAction('idle'), 2000);
        }
    }, [isRecording]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    const resetShortcut = () => {
        setShortcut(['Ctrl', 'Space']);
        setIsRecording(false);
        setLastAction('reset');
        setTimeout(() => setLastAction('idle'), 2000);
    };

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up">
            <header className="mb-4 text-center flex flex-col items-center">
                <div className="space-y-1">
                    <h2 className="text-h2 text-white">Global Shortcut</h2>
                    <p className="text-label-sm">Quick Access Registration</p>
                </div>
            </header>

            <div className="w-full max-w-xl space-y-6">
                <div className={`
                    relative flex items-center justify-center gap-6 py-10 rounded-[40px] border-2 transition-all duration-700 overflow-hidden
                    ${isRecording
                        ? 'bg-[#FF4B1F]/5 border-[#FF4B1F] shadow-[0_0_80px_rgba(255,75,31,0.1)] scale-[1.05]'
                        : lastAction === 'success'
                            ? 'bg-[#FF4B1F]/5 border-[#FF4B1F]/50 shadow-[0_0_40px_rgba(255,75,31,0.1)]'
                            : 'glass-panel border-white/5'
                    }
                `}>
                    {shortcut.map((key, index) => (
                        <React.Fragment key={index}>
                            <div className={`
                                min-w-[6.5rem] h-20 px-6 rounded-3xl flex items-center justify-center shadow-2xl border-b-[6px] transition-all duration-500
                                ${isRecording
                                    ? 'bg-white border-[#FF4B1F] scale-110'
                                    : lastAction === 'success'
                                        ? 'bg-white border-[#FF4B1F] scale-105'
                                        : 'bg-white border-zinc-200'
                                }
                            `}>
                                <span className={`text-2xl font-bold tracking-tight ${isRecording ? 'text-[#FF4B1F]' : lastAction === 'success' ? 'text-[#FF4B1F]' : 'text-black'}`}>
                                    {key === 'Control' ? 'Ctrl' : key}
                                </span>
                            </div>
                            {index < shortcut.length - 1 && (
                                <div className="p-3 rounded-full bg-white/5">
                                    <Plus size={16} className="text-zinc-500" strokeWidth={3} />
                                </div>
                            )}
                        </React.Fragment>
                    ))}

                    {isRecording && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-xl transition-all animate-reveal">
                            <div className="w-14 h-14 rounded-full border-[3px] border-[#FF4B1F] border-t-transparent animate-spin mb-6" />
                            <span className="text-white text-[11px] font-bold uppercase tracking-[0.5em] animate-pulse">Waiting for Keys...</span>
                        </div>
                    )}
                </div>

                <div className="space-y-6 flex flex-col items-center">
                    <div className="flex gap-4">
                        <button
                            onClick={() => setIsRecording(true)}
                            className="flex items-center gap-4 px-8 py-4 rounded-full border border-white/10 bg-zinc-900/50 hover:bg-zinc-800 hover:border-white/20 transition-all duration-300 group"
                        >
                            <Settings2 size={18} className="text-[#FF4B1F] group-hover:rotate-90 transition-transform duration-700" />
                            <span className="text-label-sm !text-zinc-400 group-hover:text-white">Change Shortcut</span>
                        </button>
                        <button
                            onClick={resetShortcut}
                            className="w-14 h-14 rounded-full border border-white/10 bg-zinc-900/50 hover:bg-zinc-800 hover:border-white/20 transition-all duration-300 group flex items-center justify-center"
                            title="Reset to Default"
                        >
                            <RotateCcw size={18} className="text-zinc-500 group-hover:-rotate-180 transition-transform duration-700" />
                        </button>
                    </div>

                    <p className="text-sm font-medium text-zinc-500 max-w-xs text-center leading-relaxed">
                        Press <span className="text-white font-bold tracking-wider px-3 py-1.5 bg-white/5 rounded-full border border-white/5 inline-block my-1">{shortcut.map(k => k === 'Control' ? 'Ctrl' : k).join(' + ')}</span> anytime to toggle Venscribe.
                    </p>

                    <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl transition-all duration-500 items-center justify-between pl-8 w-full max-w-md group">
                        <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-400">Confirm Shortcut</span>
                        <button
                            onClick={() => {
                                // Map display keys to Tauri Accelerator format
                                const mapped = shortcut.map(k => {
                                    if (k === 'Ctrl') return 'Control';
                                    if (k === 'Cmd') return 'CommandOrControl';
                                    return k;
                                });
                                localStorage.setItem('verba_shortcut', mapped.join('+'));
                                onNext();
                            }}
                            className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg"
                        >
                            <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StepShortcuts;
