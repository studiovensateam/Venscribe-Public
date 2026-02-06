import React from 'react';
import { Shield, Lock, Cpu, WifiOff } from 'lucide-react';

interface TabPrivacyProps {
    isDarkMode: boolean;
}

const TabPrivacy: React.FC<TabPrivacyProps> = ({ isDarkMode }) => {
    return (
        <div className="h-full overflow-y-auto px-6 py-4 space-y-8 pb-12 custom-scrollbar" role="tabpanel" id="panel-PRIVACY">

            {/* Standardized Header */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4 pb-4 border-b border-white/5">
                <div className="space-y-1 pt-1.5">
                    <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        Privacy <span className="text-[#FF4B1F]">Policy</span>
                    </h2>
                    <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                        Venscribe is built with privacy as the absolute priority.
                    </p>
                </div>
            </div>

            <div className={`flex flex-col sm:flex-row items-center gap-6 p-6 rounded-2xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'}`}>
                {/* Hero Icon */}
                <div className="relative shrink-0">
                    <div className={`absolute inset-0 rounded-full blur-xl opacity-10 ${isDarkMode ? 'bg-[#FF4B1F]' : 'bg-[#FF4B1F]'}`}></div>
                    <Shield size={48} className={`relative z-10 ${isDarkMode ? 'text-zinc-200' : 'text-zinc-700'}`} />
                    <div className={`absolute -bottom-1 -right-1 p-1 rounded-full ${isDarkMode ? 'bg-zinc-900 text-[#FF4B1F]' : 'bg-white text-[#FF4B1F] shadow-sm'}`}>
                        <Lock size={14} />
                    </div>
                </div>

                <div className="text-center sm:text-left">
                    <h3 className={`text-lg font-bold mb-1 transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Your Voice Stays Yours</h3>
                    <p className={`max-w-md text-xs font-medium leading-relaxed transition-colors ${isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                        No biological or audio data ever leaves your machine. All processing happens entirely local on your hardware.
                    </p>
                </div>
            </div>

            {/* Info Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className={`flex flex-col gap-3 p-4 rounded-xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-white/5 text-zinc-400' : 'bg-white text-zinc-600 shadow-sm'}`}>
                        <WifiOff size={20} />
                    </div>
                    <div>
                        <h4 className={`text-sm font-bold mb-1 transition-colors ${isDarkMode ? 'text-zinc-200' : 'text-zinc-900'}`}>Zero Network</h4>
                        <p className={`text-[11px] leading-relaxed transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-600'}`}>Works completely offline. Never connects to the internet for transcription.</p>
                    </div>
                </div>

                <div className={`flex flex-col gap-3 p-4 rounded-xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-white/5 text-zinc-400' : 'bg-white text-zinc-600 shadow-sm'}`}>
                        <Lock size={20} />
                    </div>
                    <div>
                        <h4 className={`text-sm font-bold mb-1 transition-colors ${isDarkMode ? 'text-zinc-200' : 'text-zinc-900'}`}>Local Storage</h4>
                        <p className={`text-[11px] leading-relaxed transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-600'}`}>All history and models are stored securely on your local hard drive.</p>
                    </div>
                </div>

                <div className={`flex flex-col gap-3 p-4 rounded-xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-white/5 text-zinc-400' : 'bg-white text-zinc-600 shadow-sm'}`}>
                        <Cpu size={20} />
                    </div>
                    <div>
                        <h4 className={`text-sm font-bold mb-1 transition-colors ${isDarkMode ? 'text-zinc-200' : 'text-zinc-900'}`}>On-Device</h4>
                        <p className={`text-[11px] leading-relaxed transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-600'}`}>Computation happens exclusively on your device's local CPU/GPU/NPU.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TabPrivacy;