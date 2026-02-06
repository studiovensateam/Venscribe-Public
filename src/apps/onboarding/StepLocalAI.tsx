import React, { useMemo } from 'react';
import { Shield, Cpu, WifiOff, Lock, ArrowRight, Zap } from 'lucide-react';
import { useSystem } from '../../core/hooks/useSystem';

interface StepProps {
    onNext: () => void;
}

const StepLocalAI: React.FC<StepProps> = ({ onNext }) => {
    const { systemInfo } = useSystem();

    const recommendation = useMemo(() => {
        if (!systemInfo) return { id: 'tiny', name: 'Tiny', reason: 'Scanning system...' };

        const vram = systemInfo.vram_total_mb;
        const isHighPerf = systemInfo.backend === 'CUDA' || systemInfo.backend === 'Metal';

        if (vram >= 8000) return { id: 'medium', name: 'Medium / Turbo', reason: 'Abundant VRAM detected for high-fidelity processing.' };
        if (vram >= 4000) return { id: 'small', name: 'Small', reason: 'Balanced performance for your GPU capacity.' };
        if (isHighPerf) return { id: 'base', name: 'Base', reason: 'Optimized for high-speed local inference.' };
        return { id: 'tiny', name: 'Tiny', reason: 'Ultra-lightweight to preserve system resources.' };
    }, [systemInfo]);

    const features = [
        { id: 'local', title: 'Local AI', desc: 'Models run entirely on your device\'s hardware (GPU/NPU).', icon: Cpu },
        { id: 'offline', title: 'Offline Mode', desc: 'No internet connection required for high-speed transcription.', icon: WifiOff },
        { id: 'encrypted', title: 'Encrypted', desc: 'Your voice data is encrypted and never leaves your machine.', icon: Shield },
        { id: 'ownership', title: 'Ownership', desc: 'You own all generated intelligence. No hidden telemetry.', icon: Lock },
    ];

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up">
            <header className="mb-6 text-center flex flex-col items-center">
                <div className="space-y-1">
                    <h2 className="text-h2 text-white">Private by Design</h2>
                    <p className="text-label-sm">Local Processing • Zero Data Leakage</p>
                </div>
            </header>

            <div className="w-full max-w-md space-y-6">
                {/* Hardware Intelligence Badge */}
                <div className="glass-panel p-4 rounded-[28px] border border-[#FF4B1F]/20 flex items-center justify-between px-6 bg-[#FF4B1F]/5 animate-reveal">
                    <div className="flex items-center gap-4">
                        <div className="p-2 rounded-xl bg-[#FF4B1F]/10">
                            <Zap size={18} className="text-[#FF4B1F] animate-pulse" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-white">Optimal Model Detected</span>
                            <span className="text-[11px] font-medium text-[#FF4B1F]">{recommendation.name}</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-[9px] font-bold text-zinc-500 uppercase tracking-tighter">{systemInfo?.gpu || "Scanning GPU..."}</div>
                        <div className="text-[9px] font-medium text-zinc-600">{recommendation.reason}</div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    {features.map((f) => {
                        const Icon = f.icon;
                        return (
                            <div
                                key={f.id}
                                className="p-5 rounded-[28px] glass-panel flex flex-col items-center text-center gap-3 group hover:bg-white/5 transition-all duration-500"
                            >
                                <div className="p-2.5 rounded-xl bg-white/5 transition-all group-hover:bg-[#FF4B1F]/20 group-hover:scale-110">
                                    <Icon size={20} className="text-zinc-400 group-hover:text-[#FF4B1F]" />
                                </div>
                                <div className="space-y-1">
                                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white">{f.title}</h3>
                                    <p className="text-[9px] font-medium leading-relaxed text-zinc-600">
                                        {f.desc}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="flex flex-col items-center gap-4 w-full">
                    <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl transition-all duration-500 items-center justify-between pl-8 w-full group">
                        <div className="flex items-center gap-4">
                            <Shield size={18} className="text-[#FF4B1F]" />
                            <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-white">Secure & Continue</span>
                        </div>
                        <button
                            onClick={onNext}
                            className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg"
                        >
                            <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                        </button>
                    </div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#FF4B1F]">Infrastructure Ready</p>
                </div>
            </div>
        </div>
    );
};

export default StepLocalAI;
