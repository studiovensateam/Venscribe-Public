import React from 'react';
import { Download, Trash2, X, Crown, Power, Languages, ChevronDown } from 'lucide-react';
import { useSystem } from "../../../core/hooks/useSystem";
import { useModels } from "../../../core/hooks/useModels";
import { useUserPlan } from "../../../core/hooks/useUserPlan";

// Models available for free users
const FREE_MODELS = ['tiny', 'base'];

interface TabModelsProps {
    isDarkMode: boolean;
    isCollapsed: boolean;
}

const TabModels: React.FC<TabModelsProps> = ({ isDarkMode, isCollapsed }) => {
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
        <div className="h-full overflow-y-auto custom-scrollbar" role="tabpanel" id="panel-MODELS">
            <div className={`max-w-[1600px] mx-auto transition-all duration-300 px-6 py-4`}>

                {/* Header Section */}
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-6 border-b border-white/5">
                    <div className="space-y-1">
                        <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                            Model <span className="text-[#FF4B1F]">Library</span>
                        </h2>
                        <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                            Deploy high-performance speech-to-text engines locally.
                        </p>
                    </div>

                    <div className={`group relative flex items-center flex-1 md:flex-initial gap-4 p-3 rounded-2xl border backdrop-blur-xl transition-all duration-500 max-w-sm ${isDarkMode
                        ? 'bg-white/5 border-white/10 hover:border-[#FF4B1F]/30 hover:bg-white/10'
                        : 'bg-zinc-100 border-black/5 hover:border-black/10 hover:bg-zinc-200/50'
                        }`}>
                        <div className="flex items-center gap-2 border-r border-white/10 pr-4 shrink-0">
                            <Languages size={12} className="text-[#FF4B1F]" />
                            <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                Language
                            </span>
                        </div>
                        <div className="relative flex-1 min-w-[160px]">
                            <select
                                value={currentLanguage}
                                onChange={(e) => setLanguage(e.target.value)}
                                className={`w-full pl-2 pr-8 py-1.5 rounded-xl text-[11px] font-black tracking-tight transition-all focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] appearance-none cursor-pointer ${isDarkMode
                                    ? 'bg-zinc-900 text-white border-white/10 hover:bg-black'
                                    : 'bg-white text-zinc-900 border-black/5 shadow-sm'
                                    }`}
                            >
                                {Object.entries(supportedLanguages).map(([code, name]) => (
                                    <option key={code} value={code}>{name}</option>
                                ))}
                            </select>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                                <ChevronDown size={14} />
                            </div>
                        </div>
                    </div>
                </header>

                {/* Models Grid */}
                <section className={`grid gap-4 ${isCollapsed
                    ? 'grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                    }`}>
                    {disconnected && (
                        <div className={`col-span-full py-16 rounded-2xl border border-dashed flex flex-col items-center justify-center text-center ${isDarkMode ? 'bg-[#1A1A1A] border-white/10' : 'bg-[#EEEDEB] border-black/5'
                            }`}>
                            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-6">
                                <Power size={32} className="text-red-500 animate-pulse" />
                            </div>
                            <h3 className={`text-xl font-black tracking-tighter mb-2 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Engine Offline</h3>
                            <p className="text-xs text-zinc-500 max-w-sm font-medium leading-relaxed">
                                The Venscribe backend is unreachable. <br /> Please restart the application to reconnect.
                            </p>
                        </div>
                    )}

                    {!disconnected && models.length === 0 && (
                        <div className={`col-span-full py-24 rounded-2xl border border-dashed flex flex-col items-center justify-center text-center ${isDarkMode ? 'bg-[#1A1A1A] border-white/10' : 'bg-[#EEEDEB] border-black/5'
                            }`}>
                            <div className="relative w-12 h-12 mb-6">
                                <div className="absolute inset-0 rounded-full border-4 border-[#FF4B1F]/20" />
                                <div className="absolute inset-0 rounded-full border-4 border-t-[#FF4B1F] animate-spin" />
                            </div>
                            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Scanning local repository...</p>
                        </div>
                    )}

                    {!disconnected && models.map(model => {
                        const accessible = isModelAccessible(model.id);
                        const isLocked = !accessible;
                        const isActive = model.status === 'active';
                        const isInstalled = model.status === 'installed';
                        const isDownloading = model.status === 'downloading';

                        return (
                            <div key={model.id} className={`group relative rounded-2xl transition-all duration-300 flex flex-col overflow-hidden border ${isDarkMode
                                ? isActive
                                    ? 'bg-[#1A1A1A] border-[#FF4B1F]/50'
                                    : 'bg-[#1A1A1A] border-white/5 hover:border-white/10'
                                : isActive
                                    ? 'bg-white border-[#FF4B1F]'
                                    : 'bg-[#EEEDEB] border-black/10 hover:border-black/20'
                                } ${isLocked ? 'opacity-60' : ''}`}>

                                <div className={`flex-1 p-4 flex flex-col transition-colors duration-300 ${isActive
                                    ? isDarkMode ? 'bg-black/20' : 'bg-white/50'
                                    : ''
                                    }`}>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center flex-wrap gap-2">
                                            <h4 className={`text-lg font-black tracking-tighter truncate max-w-[110px] ${isActive ? 'text-[#FF4B1F]' : isDarkMode ? 'text-white' : 'text-zinc-900'
                                                }`}>
                                                {model.name}
                                            </h4>
                                            {isActive && (
                                                <div className="w-1.5 h-1.5 rounded-full bg-[#FF4B1F] animate-pulse shrink-0" />
                                            )}
                                            <span className={`text-[9px] font-mono font-black px-1.5 py-0.5 rounded-md shrink-0 border ${isDarkMode ? 'bg-white/5 text-zinc-500 border-white/5' : 'bg-black/5 text-zinc-400 border-black/5'
                                                }`}>
                                                {(model.size || '0GB').toUpperCase()}
                                            </span>
                                        </div>
                                        {isLocked && (
                                            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 shrink-0 border border-amber-500/10">
                                                <Crown size={14} strokeWidth={2.5} />
                                            </div>
                                        )}
                                    </div>

                                    {/* Status Display */}
                                    {isDownloading && (
                                        <div className="space-y-2 mb-4">
                                            <div className="flex justify-between items-end">
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-black text-[#FF4B1F] uppercase tracking-widest animate-pulse">Downloading</span>
                                                    <span className={`text-[9px] font-mono ${isDarkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                                        {model.progress_details?.speed || 'Connecting...'}
                                                    </span>
                                                </div>
                                                <span className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                                    {model.progress?.toFixed(0)}%
                                                </span>
                                            </div>
                                            <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-zinc-100'}`}>
                                                <div
                                                    className="h-full bg-gradient-to-r from-[#FF4B1F] to-orange-400 transition-all duration-300"
                                                    style={{ width: `${model.progress || 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    )
                                    }

                                    <div className="mt-auto flex flex-col gap-2">
                                        {isLocked ? (
                                            <button className="w-full h-10 flex items-center justify-center gap-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.15em] bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/20 opacity-80 cursor-not-allowed">
                                                <Crown size={10} strokeWidth={3} />
                                                <span>Unlock Pro</span>
                                            </button>
                                        ) : isDownloading ? (
                                            <button
                                                onClick={() => cancelDownload(model.id)}
                                                className={`group/abort w-full h-10 flex items-center justify-center gap-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.15em] transition-all border ${isDarkMode
                                                    ? 'border-white/10 hover:bg-red-500/10 text-zinc-400 hover:text-red-500 hover:border-red-500/30'
                                                    : 'border-black/10 hover:bg-red-50 text-zinc-500 hover:text-red-600 hover:border-red-200 shadow-sm'
                                                    }`}
                                            >
                                                <X size={10} strokeWidth={3} className="group-hover/abort:rotate-90 transition-transform duration-300" />
                                                <span>Abort</span>
                                            </button>
                                        ) : isActive ? (
                                            <div className="w-full h-10 flex items-center justify-center gap-3 rounded-xl text-[10px] font-black uppercase tracking-[0.15em] bg-[#FF4B1F]/10 text-[#FF4B1F] border border-[#FF4B1F]/20">
                                                <span>Active Engine</span>
                                            </div>
                                        ) : isInstalled ? (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => switchModel(model.id)}
                                                    className={`flex-1 h-10 flex items-center justify-center rounded-xl text-[10px] font-bold uppercase tracking-[0.15em] transition-all hover:scale-[1.02] active:scale-[0.98] ${isDarkMode
                                                        ? 'bg-white text-black hover:bg-zinc-200'
                                                        : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-lg'
                                                        }`}
                                                >
                                                    Select
                                                </button>
                                                <button
                                                    onClick={() => deleteModel(model.id)}
                                                    className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all border ${isDarkMode
                                                        ? 'border-white/10 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 hover:border-red-500/30'
                                                        : 'border-black/10 text-zinc-600 hover:text-red-600 hover:bg-red-50 shadow-sm'
                                                        }`}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => downloadModel(model.id)}
                                                className="group/install w-full h-10 flex items-center justify-center gap-3 rounded-xl text-[10px] font-bold uppercase tracking-[0.15em] bg-[#FF4B1F] text-white shadow-xl shadow-[#FF4B1F]/20 hover:shadow-[#FF4B1F]/40 hover:scale-[1.02] active:scale-[0.98] transition-all"
                                            >
                                                <Download size={14} strokeWidth={3} className="group-hover/install:-translate-y-0.5 transition-transform" />
                                                <span>Install</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </section >
            </div >
        </div >
    );
};

export default TabModels;
