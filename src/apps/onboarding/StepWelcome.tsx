import { CheckCircle2, ArrowRight } from 'lucide-react';
import Logo from '../../shared_components/Logo';

interface StepProps {
    onNext: () => void;
    isDarkMode: boolean;
}

const StepWelcome: React.FC<StepProps> = ({ onNext, isDarkMode: _isDarkMode }) => {
    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up text-center h-full justify-center">
            <div className="flex flex-col items-center space-y-8">
                <div className="relative">
                    <div className="flex items-center justify-center p-6">
                        <Logo size={120} isDarkMode={true} />
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-[#FF4B1F] text-white p-3 rounded-full shadow-2xl border-[3px] border-black z-10">
                        <CheckCircle2 size={24} strokeWidth={3} />
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-h2 text-white leading-tight">
                        You're All Set.
                    </h2>
                    <p className="text-label-sm max-w-sm mx-auto">
                        Setup is complete. You are now ready to experience high-performance local intelligence.
                    </p>
                </div>

                <div className="w-full max-w-sm pt-4">
                    <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl transition-all duration-500 items-center justify-between pl-8 w-full max-w-md group">
                        <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-white">Get Started</span>
                        <button
                            onClick={onNext}
                            className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg"
                        >
                            <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                        </button>
                    </div>

                    <p className="mt-4 text-[9px] font-bold uppercase tracking-[0.4em] text-zinc-700 opacity-60">
                        Studio Vensa © 2026
                    </p>
                </div>
            </div>
        </div>
    );
};

export default StepWelcome;
