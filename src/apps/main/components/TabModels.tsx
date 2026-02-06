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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                            <div key={model.id} className={`group relative p-5 rounded-3xl border transition-all duration-500 flex flex-col justify-between overflow-hidden min-h-[160px] ${isDarkMode
                                ? model.status === 'active'
                                    ? 'bg-[#0A0A0A] border-emerald-500/50 hover:border-emerald-500 shadow-[0_8px_40px_rgba(16,185,129,0.2)]'
                                    : 'bg-[#0A0A0A] border-white/10 hover:border-[#FF4B1F]/50 shadow-[0_8px_40px_rgba(0,0,0,0.5)]'
                                : model.status === 'active'
                                    ? 'bg-[#EEEDEB] border-emerald-300 shadow-[0_8px_30px_rgba(16,185,129,0.1)]'
                                    : 'bg-[#EEEDEB] border-black/5 hover:border-black/10 shadow-sm hover:shadow-md'
                                } ${isLocked ? 'opacity-60 grayscale-[0.8]' : ''}`}>

                                {/* Premium Glow Background */}
                                {isDarkMode && !isLocked && (
                                    <div className={`absolute top-0 right-0 w-32 h-32 blur-[60px] rounded-full -mr-16 -mt-16 transition-all duration-500 ${model.status === 'active' ? 'bg-emerald-500/10 group-hover:bg-emerald-500/20' : 'bg-[#FF4B1F]/10 group-hover:bg-[#FF4B1F]/20'
                                        }`} />
                                )}

                                <div className="space-y-4 relative z-10">
                                    <div className="flex justify-between items-start">
                                        <div className="flex flex-col gap-0.5 flex-1">
                                            <div className="flex items-center gap-2">
                                                <h4 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                                    {model.name}
                                                </h4>
                                                {model.status === 'active' && (
                                                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[8px] font-black uppercase tracking-widest shadow-[0_0_12px_rgba(16,185,129,0.5)]">
                                                        Active
                                                    </div>
                                                )}
                                            </div>
                                            <span className={`text-[11px] font-bold ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                                {model.size}
                                            </span>
                                        </div>

                                        {isLocked ? (
                                            <div className="p-2 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 backdrop-blur-md">
                                                <Crown size={16} fill="currentColor" />
                                            </div>
                                        ) : model.status === 'downloading' ? (
                                            <button
                                                onClick={() => cancelDownload(model.id)}
                                                className={`p-2 rounded-2xl transition-all duration-300 ${isDarkMode ? 'bg-white/5 hover:bg-red-500/20 text-zinc-400 hover:text-red-400' : 'bg-black/5 hover:bg-red-50 text-zinc-500'}`}
                                            >
                                                <X size={18} strokeWidth={3} />
                                            </button>
                                        ) : model.status === 'active' ? (
                                            <div className="p-2 rounded-2xl text-emerald-500 bg-emerald-500/10 border border-emerald-500/20">
                                                <CheckCircle2 size={18} strokeWidth={2.5} />
                                            </div>
                                        ) : model.status === 'available' ? (
                                            <div className="p-2 rounded-2xl text-zinc-500 bg-zinc-500/10 border border-zinc-500/10">
                                                <Download size={18} strokeWidth={2.5} />
                                            </div>
                                        ) : null}
                                    </div>

                                    {model.status === 'downloading' && (
                                        <div className="space-y-1.5 pt-1">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-baseline gap-1.5 overflow-hidden">
                                                    <span className="text-[#FF4B1F] text-[10px] font-black uppercase tracking-widest animate-pulse whitespace-nowrap">Initializing Assets...</span>
                                                    <span className={`text-[9px] font-mono font-bold truncate opacity-50 ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>{model.progress_details?.speed}</span>
                                                </div>
                                                <span className={`text-xs font-black italic tracking-tighter shrink-0 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{model.progress?.toFixed(0)}%</span>
                                            </div>
                                            <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-zinc-100'}`}>
                                                <div
                                                    className="h-full bg-gradient-to-r from-[#FF4B1F] via-orange-500 to-amber-400 transition-all duration-700 ease-out shadow-[0_0_20px_rgba(255,75,31,0.4)]"
                                                    style={{ width: `${model.progress || 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-4 relative z-10 flex items-center justify-end gap-3 border-t border-white/5">
                                    {(model.status === 'installed' || model.status === 'active') && !isLocked && (
                                        <button
                                            onClick={() => deleteModel(model.id)}
                                            disabled={model.status === 'active'}
                                            className={`h-10 w-10 flex items-center justify-center rounded-2xl transition-all duration-300 ${isDarkMode
                                                ? 'bg-white/5 text-zinc-600 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-30'
                                                : 'bg-zinc-50 text-zinc-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30'}`}
                                            title={model.status === 'active' ? "Cannot delete active model" : "Delete model"}
                                        >
                                            <Trash2 size={18} strokeWidth={2.5} />
                                        </button>
                                    )}

                                    {isLocked ? (
                                        <button className="h-10 flex items-center gap-2 px-5 rounded-2xl text-[11px] font-black bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/20 hover:scale-105 active:scale-95 transition-all whitespace-nowrap">
                                            <Crown size={14} fill="currentColor" />
                                            Upgrade Now
                                        </button>
                                    ) : model.status === 'installed' ? (
                                        <button
                                            onClick={() => switchModel(model.id)}
                                            className={`h-10 px-5 rounded-2xl text-[11px] font-black transition-all duration-500 hover:scale-[1.03] active:scale-[0.97] whitespace-nowrap ${isDarkMode ? 'bg-white text-black shadow-xl shadow-white/5 hover:shadow-white/10' : 'bg-black text-white shadow-xl hover:bg-zinc-800'}`}
                                        >
                                            Load Engine
                                        </button>
                                    ) : model.status === 'available' ? (
                                        <button
                                            onClick={() => downloadModel(model.id)}
                                            className="h-10 flex items-center gap-2 px-5 rounded-2xl text-[11px] font-black bg-[#FF4B1F] text-white shadow-2xl shadow-[#FF4B1F]/30 hover:shadow-[#FF4B1F]/50 hover:scale-[1.03] active:scale-[0.97] transition-all duration-500 whitespace-nowrap"
                                        >
                                            <Download size={15} strokeWidth={3} />
                                            Get Model
                                        </button>
                                    ) : null}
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
