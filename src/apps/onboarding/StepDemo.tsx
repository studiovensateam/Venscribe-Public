
import React, { useState, useEffect } from 'react';
import { Mic, CheckCircle, ArrowRight } from 'lucide-react';
import { useAudioRecorder } from '../../core/hooks/useAudioRecorder';
// import { useModels } from '../../core/hooks/useModels';

interface StepProps {
    onNext: () => void;
}

const StepDemo: React.FC<StepProps> = ({ onNext }) => {
    const [isVerified, setIsVerified] = useState(false);
    const [transcript, setTranscript] = useState('');

    const { isRecording, isConnected, startRecording, stopRecording } = useAudioRecorder({
        onTranscription: (text, isFinal) => {
            if (isFinal) {
                setTranscript(prev => prev + ' ' + text);
            } else {
                setTranscript(text);
            }
        }
    });

    const toggleRecording = () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording('dictation');
        }
    };

    useEffect(() => {
        if (transcript && transcript.length > 5) {
            setIsVerified(true);
        }
    }, [transcript]);

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up">
            <header className="mb-8 text-center flex flex-col items-center">
                <div className="space-y-1">
                    <h2 className="text-4xl md:text-5xl font-medium tracking-tighter text-white">Test Drive</h2>
                    <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-500">Verify Audio & Intelligence</p>
                </div>

                <div className="mt-8 flex items-center justify-center gap-3">
                    <div className="px-5 py-2.5 rounded-full bg-white/5 border border-white/10 flex items-center gap-2.5">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Tiny Model</span>
                    </div>
                    {!isConnected && (
                        <div className="px-5 py-2.5 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center gap-2.5">
                            <div className="w-2 h-2 rounded-full bg-rose-500" />
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-500">Backend Offline</span>
                        </div>
                    )}
                </div>
            </header>

            <div className="w-full max-w-xl space-y-6">
                <div className="relative min-h-[160px] glass-panel rounded-[32px] p-8 flex flex-col items-center justify-center group overflow-hidden transition-all duration-700">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#FF4B1F]/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                    {transcript ? (
                        <p className="text-2xl font-medium text-white animate-fade-in leading-snug tracking-tight">
                            "{transcript}"
                        </p>
                    ) : (
                        <p className="text-sm font-medium text-zinc-500 transition-opacity max-w-[280px]">
                            Speak into your microphone... the AI will type here.
                        </p>
                    )}

                    {isRecording && (
                        <div className="absolute bottom-8 right-10 flex items-center gap-3 animate-reveal">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                            </span>
                            <span className="text-[9px] font-bold uppercase text-rose-500 tracking-[0.3em]">Listening</span>
                        </div>
                    )}
                </div>

                <div className="flex flex-col items-center gap-10">
                    <button
                        onClick={toggleRecording}
                        disabled={!isConnected}
                        className={`
                            w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl relative group
                            ${isRecording
                                ? 'bg-rose-500 text-white shadow-[0_0_60px_rgba(244,63,94,0.3)] scale-110'
                                : 'bg-white text-black hover:scale-105 active:scale-95'
                            }
                            ${!isConnected ? 'opacity-20 cursor-not-allowed grayscale' : ''}
                        `}
                    >
                        {isRecording ? (
                            <div className="w-10 h-10 border-2 border-white/30 rounded-full flex items-center justify-center">
                                <div className="w-4 h-4 bg-white rounded-sm animate-pulse" />
                            </div>
                        ) : (
                            <Mic size={36} />
                        )}
                        <div className="absolute -inset-4 rounded-full border border-white/5 group-hover:border-white/10 transition-colors" />
                    </button>

                    <div className="space-y-8 w-full flex flex-col items-center">
                        {isVerified ? (
                            <div className="w-full space-y-6 animate-reveal">
                                <div className="flex items-center justify-center gap-3 text-emerald-500">
                                    <CheckCircle size={18} />
                                    <span className="text-[10px] font-bold uppercase tracking-[0.4em]">System Verified</span>
                                </div>
                                <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl transition-all duration-500 items-center justify-between pl-8 w-full group">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-400">Complete Cleanup</span>
                                    <button
                                        onClick={onNext}
                                        className="h-12 w-12 flex-shrink-0 aspect-square bg-[#FF4B1F] text-white rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-[1.05]"
                                    >
                                        <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-600 max-w-xs mx-auto leading-relaxed">
                                Click the microphone to start/stop verification.
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StepDemo;
