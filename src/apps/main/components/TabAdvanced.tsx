import { Download, AlertOctagon, RefreshCw, HardDrive, Database, LogOut, Loader2 } from 'lucide-react';
import React, { useState } from 'react';
import ModalConfirm from './ui/ModalConfirm';
import { useSystem } from '../../../core/hooks/useSystem';
import { useAuth } from '../../../core/context/AuthContext';
import { useUserPlan } from '../../../core/hooks/useUserPlan';
import { save } from '@tauri-apps/plugin-dialog';
import { writeTextFile } from '@tauri-apps/plugin-fs';

interface TabAdvancedProps {
    isDarkMode: boolean;
    onClearHistory: () => void;
    onResetApp: () => void;
    history: any[]; // HistoryEntry[] - using any[] to avoid complex import if type not easily accessible here
}

const TabAdvanced: React.FC<TabAdvancedProps> = ({ isDarkMode, onClearHistory, onResetApp, history }) => {
    const { storageInfo } = useSystem();
    const { user, signOut } = useAuth();
    const { plan, isLoading: planLoading } = useUserPlan();


    const userInitials = user?.email ? user.email.slice(0, 2).toUpperCase() : 'U';
    const displayName = user?.displayName || user?.email?.split('@')[0] || 'User';
    const planLabel = plan === 'pro' ? 'Pro' : 'Starter';
    const isPro = plan === 'pro';

    const [modalConfig, setModalConfig] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        action: () => void;
        confirmText?: string;
        isDanger?: boolean;
    }>({
        isOpen: false,
        title: '',
        message: '',
        action: () => { },
        confirmText: 'Confirm',
        isDanger: false
    });

    const openModal = (title: string, message: string, action: () => void, confirmText = "Confirm", isDanger = false) => {
        setModalConfig({
            isOpen: true,
            title,
            message,
            action,
            confirmText,
            isDanger
        });
    };

    const closeModal = () => {
        setModalConfig(prev => ({ ...prev, isOpen: false }));
    };

    const handleSignOut = () => {
        openModal(
            "Sign Out",
            "Are you sure you want to sign out?",
            signOut,
            "Sign Out",
            false
        );
    };

    const [isExporting, setIsExporting] = useState(false);

    const handleExportData = async (format: 'json' | 'txt') => {
        if (!history || history.length === 0) {
            console.warn("No history data to export");
            return;
        }

        setIsExporting(true);
        try {
            let content = "";
            let extension = format;

            if (format === 'json') {
                content = JSON.stringify(history, null, 2);
            } else {
                content = history.map((entry: any) =>
                    `[${entry.timestamp || new Date().toLocaleString()}] ${entry.text}`
                ).join('\n\n');
            }

            const path = await save({
                filters: [{
                    name: format.toUpperCase(),
                    extensions: [extension]
                }],
                defaultPath: `venscribe_history_${new Date().toISOString().split('T')[0]}.${extension}`
            });

            if (path) {
                await writeTextFile(path, content);
                console.log("Export successful to:", path);
                // Optional: Simple alert since we don't have a toast system here yet
                alert("Export Successful!");
            }
        } catch (err) {
            console.error("Export failed:", err);
            alert("Export failed. Please check console for details.");
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="h-full overflow-y-auto px-6 py-4 space-y-8 pb-12 custom-scrollbar" role="tabpanel" id="panel-ADVANCED">

            {/* Standardized Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-6 border-b border-white/5">
                <div className="space-y-1">
                    <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        Account <span className="text-[#FF4B1F]">Management</span>
                    </h2>
                    <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                        Manage your local storage, session, and data exports.
                    </p>
                </div>
            </div>

            {/* Storage Assets Section */}
            < section >
                <h3 className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    Local Assets & Storage
                </h3>
                <div className={`p-6 rounded-xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'}`}>
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDarkMode ? 'bg-white/5 text-[#FF4B1F]' : 'bg-[#FF4B1F]/10 text-[#FF4B1F]'}`}>
                                <HardDrive size={20} />
                            </div>
                            <div>
                                <h4 className={`text-sm font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Disk Usage</h4>
                                <p className={`text-xs ${isDarkMode ? 'text-zinc-500' : 'text-zinc-600'}`}>Venscribe Local Directory</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className={`text-xl font-black ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{storageInfo?.total_str || "0 MB"}</span>
                            <p className="text-[9px] uppercase font-bold tracking-widest text-zinc-500 mt-0.5">Total Payload</p>
                        </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-6">
                        <div className={`h-2.5 w-full rounded-full overflow-hidden flex ${isDarkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                            {storageInfo?.models.map((m, idx) => (
                                <div
                                    key={m.id}
                                    style={{ width: `${(m.size_bytes / (storageInfo.total_bytes || 1)) * 100}%` }}
                                    className={`h-full transition-all duration-700 ${idx === 0 ? 'bg-[#FF4B1F]' :
                                        idx === 1 ? 'bg-orange-500' :
                                            idx === 2 ? 'bg-amber-400' : 'bg-zinc-600'
                                        }`}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Breakdown List */}
                    <div className="space-y-3">
                        {storageInfo?.models.map((m) => (
                            <div key={m.id} className="flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <Database size={14} className={m.id === 'app_system' ? 'text-zinc-500' : 'text-[#FF4B1F]'} />
                                    <span className={`text-xs font-semibold ${isDarkMode ? 'text-zinc-400' : 'text-zinc-700'}`}>{m.name}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`text-[10px] font-mono font-bold ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>{m.size_str}</span>
                                    <div className={`w-1 h-1 rounded-full ${m.id === 'app_system' ? 'bg-zinc-700' : 'bg-[#FF4B1F]'}`} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section >

            {/* Account Section */}
            < section >
                <h3 className={`text-sm font-bold uppercase tracking-wider mb-4 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>
                    Account & Session
                </h3>
                <div className={`p-6 rounded-xl border ${isDarkMode ? 'bg-[#1A1A1A] border-white/5' : 'bg-[#EEEDEB] border-black/10'
                    }`}>
                    {user ? (
                        <>
                            <div className="flex items-center gap-4 mb-6">
                                <div className="w-16 h-16 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-500 font-bold text-2xl shadow-inner">
                                    {userInitials}
                                </div>
                                <div>
                                    <h2 className={`text-lg font-bold transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{displayName}</h2>
                                    <p className={`text-sm transition-colors ${isDarkMode ? 'text-zinc-400' : 'text-zinc-900'}`}>{user.email}</p>
                                    <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${isPro
                                        ? (isDarkMode ? 'bg-[#FF4B1F]/20 text-[#FF4B1F]' : 'bg-[#FF4B1F]/10 text-[#FF4B1F]')
                                        : (isDarkMode ? 'bg-zinc-700 text-zinc-400' : 'bg-zinc-200 text-zinc-600')
                                        }`}>
                                        {planLoading ? '...' : planLabel}
                                    </span>
                                </div>
                            </div>

                            <div className={`flex justify-between items-center py-3 border-t ${isDarkMode ? 'border-white/5' : 'border-black/10'}`}>
                                <div className="flex items-center gap-2">
                                    <Download size={16} className={`transition-colors ${isDarkMode ? 'text-zinc-400' : 'text-zinc-700'}`} />
                                    <span className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-300' : 'text-zinc-900'}`}>Export All Data</span>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        disabled={isExporting}
                                        onClick={() => handleExportData('json')}
                                        className={`text-xs px-3 py-1.5 rounded-lg border transition-all flex items-center gap-2 ${isDarkMode ? 'border-white/10 hover:bg-white/5 disabled:bg-transparent' : 'border-black/10 hover:bg-black/5 disabled:bg-transparent'} ${isExporting ? 'opacity-50' : ''}`}
                                    >
                                        {isExporting ? <Loader2 size={12} className="animate-spin text-zinc-500" /> : null}
                                        JSON
                                    </button>
                                    <button
                                        disabled={isExporting}
                                        onClick={() => handleExportData('txt')}
                                        className={`text-xs px-3 py-1.5 rounded-lg border transition-all flex items-center gap-2 ${isDarkMode ? 'border-white/10 hover:bg-white/5 disabled:bg-transparent' : 'border-black/10 hover:bg-black/5 disabled:bg-transparent'} ${isExporting ? 'opacity-50' : ''}`}
                                    >
                                        TXT
                                    </button>
                                </div>
                            </div>
                            <div className={`flex justify-between items-center py-3 border-t ${isDarkMode ? 'border-white/5' : 'border-black/5'}`}>
                                <div className="flex items-center gap-2">
                                    <LogOut size={16} className="text-red-500" />
                                    <span className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-300' : 'text-zinc-900'}`}>Sign Out</span>
                                </div>
                                <button
                                    onClick={handleSignOut}
                                    className="text-xs px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 transition-colors"
                                >
                                    Sign Out
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-4">
                            <p className={`text-sm ${isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>Not signed in</p>
                        </div>
                    )}
                </div>
            </section >

            {/* Danger Zone - Semantic colors are OK here for warnings */}
            < section >
                <div className={`border border-red-500/30 rounded-xl overflow-hidden ${isDarkMode ? 'bg-red-500/5' : 'bg-red-50'}`}>
                    <div className="px-6 py-3 bg-red-500/10 border-b border-red-500/20 flex items-center gap-2">
                        <AlertOctagon size={18} className="text-red-500" />
                        <h3 className="text-sm font-bold text-red-500 uppercase tracking-wider">Danger Zone</h3>
                    </div>
                    <div className="p-6 space-y-4">
                        <div className="flex justify-between items-center">
                            <div>
                                <h4 className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-200' : 'text-zinc-900'}`}>Clear All History</h4>
                                <p className={`text-xs transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>Permanently removes all transcription logs.</p>
                            </div>
                            <button
                                onClick={() => openModal(
                                    "Clear History",
                                    "Are you sure you want to delete all transcription history? This cannot be undone.",
                                    onClearHistory,
                                    "Clear All",
                                    true
                                )}
                                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-red-500/20"
                            >
                                Clear History
                            </button>
                        </div>
                        <div className={`h-px w-full ${isDarkMode ? 'bg-red-500/20' : 'bg-red-200'}`}></div>
                        <div className="flex justify-between items-center">
                            <div>
                                <h4 className={`text-sm font-medium transition-colors ${isDarkMode ? 'text-zinc-200' : 'text-zinc-900'}`}>Factory Reset App</h4>
                                <p className={`text-xs transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'}`}>Wipes settings, models, and data.</p>
                            </div>
                            <button
                                onClick={() => openModal(
                                    "Factory Reset",
                                    "WARNING: This will reset all settings, models, and data to factory defaults. The app will restart immediately.",
                                    onResetApp,
                                    "Reset App",
                                    true
                                )}
                                className="flex items-center gap-2 px-4 py-2 border border-red-500 text-red-500 hover:bg-red-500 hover:text-white text-xs font-bold rounded-lg transition-colors"
                            >
                                <RefreshCw size={12} />
                                Reset App
                            </button>
                        </div>
                    </div>
                </div>
            </section >

            <ModalConfirm
                isOpen={modalConfig.isOpen}
                onClose={closeModal}
                onConfirm={modalConfig.action}
                title={modalConfig.title}
                message={modalConfig.message}
                confirmText={modalConfig.confirmText}
                isDanger={modalConfig.isDanger}
                isDarkMode={isDarkMode}
            />

        </div >
    );
};

export default TabAdvanced;