import React from 'react';
import { Download, Trash2, X, Crown, Power, Library, CheckCircle2, ChevronDown } from 'lucide-react';
import { useSystem } from "../../../core/hooks/useSystem";
import { useModels } from "../../../core/hooks/useModels";
import { useUserPlan } from "../../../core/hooks/useUserPlan";

// Models available for free users
const FREE_MODELS = ['tiny', 'base'];

interface TabModelsProps {
    isDarkMode: boolean;
}

const TabModels: React.FC<TabModelsProps> = ({ isDarkMode }) => {
    const { models, switchModel, downloadModel, deleteModel, cancelDownload, disconnected } = useModels();
    const { plan } = useUserPlan();
    const { supportedLanguages, currentLanguage, setLanguage } = useSystem();

    const isPro = plan === 'pro';

    // Check if a model is accessible for the current plan
    const isModelAccessible = (modelId: string) => {
        if (isPro) return true;
        return FREE_MODELS.includes(modelId.toLowerCase());
    };

    return (
        <div className="h-full overflow-y-auto px-6 py-4 space-y-8 pb-12 custom-scrollbar" role="tabpanel" id="panel-MODELS">
            {/* AI Models Section */}
            <section aria-labelledby="ai-models-heading">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6 pb-6 border-b border-white/5">
                    <div className="space-y-1 pt-1.5">
                        <h1 id="ai-models-heading" className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                            Model <span className="text-[#FF4B1F]">Library</span>
                        </h1>
                        <p className={`text-xs max-w-xl font-medium leading-tight ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                            Deploy high-performance speech-to-text engines locally.
                        </p>
                    </div>

                    <div className={`relative flex flex-col gap-2 p-4 rounded-2xl border backdrop-blur-md transition-all duration-500 ${isDarkMode ? 'bg-white/5 border-white/10 hover:border-[#FF4B1F]/30' : 'bg-[#EEEDEB] border-black/10 hover:border-black/20'}`}>
                        <div className="flex items-center gap-2 mb-1">
                            <Library size={14} className="text-[#FF4B1F]" />
                            <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>Transcription Language</span>
                        </div>
                        <div className="relative">
                            <select
                                value={currentLanguage}
                                onChange={(e) => setLanguage(e.target.value)}
                                className={`w-full pl-3 pr-10 py-2 rounded-xl text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] appearance-none cursor-pointer ${isDarkMode ? 'bg-zinc-900 text-white border-white/10 hover:bg-zinc-800' : 'bg-[#EEEDEB] text-zinc-900 border-black/5'}`}
                            >
                                {Object.entries(supportedLanguages).map(([code, name]) => (
                                    <option key={code} value={code}>{name}</option>
                                ))}
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                                <ChevronDown size={14} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                    {disconnected && (
                        <div className={`col-span-full p-12 rounded-2xl border border-dashed flex flex-col items-center justify-center text-center ${isDarkMode ? 'bg-zinc-900/50 border-white/10 text-zinc-500' : 'bg-zinc-50 border-black/10 text-zinc-400'
                            }`}>
                            <Power size={32} className="mb-4 opacity-20" />
                            <h3 className="text-lg font-bold mb-1">Engine Offline</h3>
                            <p className="text-sm max-w-xs">The Venscribe backend is unreachable. Please restart the application or check your system logs.</p>
                        </div>
                    )}
                    {!disconnected && models.length === 0 && (
                        <div className={`col-span-full p-12 rounded-2xl border border-dashed flex flex-col items-center justify-center text-center ${isDarkMode ? 'bg-zinc-900/50 border-white/10 text-zinc-500' : 'bg-zinc-50 border-black/10 text-zinc-400'
                            }`}>
                            <p className="text-sm font-medium">Scanning for available models...</p>
                        </div>
                    )}
                    {!disconnected && models.map(model => {
                        const accessible = isModelAccessible(model.id);
                        const isLocked = !accessible;

                        return (
                            <div key={model.id} className={`group relative rounded-2xl border transition-all duration-300 flex flex-col overflow-hidden ${isDarkMode
                                ? model.status === 'active'
                                    ? 'bg-[#0A0A0A] border-emerald-500/50 hover:border-emerald-500 shadow-[0_4px_20px_rgba(16,185,129,0.2)]'
                                    : 'bg-[#0A0A0A] border-white/5 hover:border-white/10 hover:shadow-xl hover:shadow-black/50'
                                : model.status === 'active'
                                    ? 'bg-white border-emerald-500 shadow-md'
                                    : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md'
                                } ${isLocked ? 'opacity-60 grayscale-[0.8]' : ''}`}>

                                <div className="p-3 flex-1 flex flex-col relative z-10">
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="flex items-center gap-2 overflow-hidden">
                                            <h4 className={`text-base font-bold tracking-tight truncate ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                                {model.name}
                                            </h4>
                                            <span className={`text-[9px] font-mono tracking-wide uppercase px-1.5 py-0.5 rounded ${isDarkMode ? 'bg-white/5 text-zinc-500' : 'bg-black/5 text-zinc-500'}`}>
                                                {model.size}
                                            </span>
                                            {model.status === 'active' && (
                                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" strokeWidth={3} />
                                            )}
                                            {isLocked && <Crown size={14} className="text-amber-500 shrink-0" strokeWidth={3} />}
                                        </div>
                                    </div>

                                    {/* Progress Bar (Compact) */}
                                    {model.status === 'downloading' ? (
                                        <div className="mt-auto space-y-1">
                                            <div className="flex justify-between items-center text-[9px]">
                                                <span className="text-[#FF4B1F] font-black uppercase tracking-wider animate-pulse">DL</span>
                                                <span className={`font-mono ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>{model.progress?.toFixed(0)}%</span>
                                            </div>
                                            <div className={`h-1 w-full rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-zinc-100'}`}>
                                                <div
                                                    className="h-full bg-[#FF4B1F]"
                                                    style={{ width: `${model.progress || 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mt-auto" />
                                    )}
                                </div>

                                {/* Action Footer (Slim) */}
                                <div className={`px-3 pb-3 pt-0`}>
                                    {isLocked ? (
                                        <button className="w-full h-8 flex items-center justify-center gap-2 rounded-xl text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500/10 to-orange-500/10 text-amber-500 border border-amber-500/20 cursor-not-allowed opacity-80">
                                            <Crown size={10} strokeWidth={3} />
                                            <span>Premium</span>
                                        </button>
                                    ) : model.status === 'downloading' ? (
                                        <button
                                            onClick={() => cancelDownload(model.id)}
                                            className={`w-full h-8 flex items-center justify-center gap-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all border ${isDarkMode ? 'border-white/5 hover:bg-red-500/10 text-zinc-500 hover:text-red-500' : 'border-black/5 hover:bg-red-50 text-zinc-400 hover:text-red-500'}`}
                                        >
                                            <X size={10} strokeWidth={3} />
                                            <span>Cancel</span>
                                        </button>
                                    ) : model.status === 'active' ? (
                                        <div className="w-full h-8 flex items-center justify-center gap-2 rounded-xl text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                            <span>Active</span>
                                        </div>
                                    ) : model.status === 'installed' ? (
                                        <div className="flex gap-1.5">
                                            <button
                                                onClick={() => switchModel(model.id)}
                                                className={`flex-1 h-8 flex items-center justify-center gap-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all hover:scale-[1.02] active:scale-[0.98] ${isDarkMode ? 'bg-white text-black hover:bg-zinc-200' : 'bg-black text-white hover:bg-zinc-800'}`}
                                            >
                                                Load
                                            </button>
                                            <button
                                                onClick={() => deleteModel(model.id)}
                                                className={`w-8 h-8 flex items-center justify-center rounded-xl transition-colors border ${isDarkMode ? 'border-white/5 text-zinc-600 hover:text-red-400 hover:bg-red-500/10' : 'border-black/5 text-zinc-400 hover:text-red-600 hover:bg-red-50'}`}
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => downloadModel(model.id)}
                                            className="w-full h-8 flex items-center justify-center gap-2 rounded-xl text-[9px] font-black uppercase tracking-wider bg-[#FF4B1F] text-white shadow-lg shadow-[#FF4B1F]/20 hover:shadow-[#FF4B1F]/40 hover:scale-[1.02] active:scale-[0.98] transition-all"
                                        >
                                            <Download size={10} strokeWidth={3} />
                                            <span>Get</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
};

export default TabModels;
