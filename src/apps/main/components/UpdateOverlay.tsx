import React, { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { appCacheDir, join } from '@tauri-apps/api/path';
import { downloadUpdateV2, extractUpdateV2, applyUpdateV2 } from '../../../core/updater';
import { Download, Package, Power, X, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';

interface UpdateOverlayProps {
    isVisible: boolean;
    updateData: {
        version: string;
        notes: string;
        url: string;
    } | null;
    isDarkMode: boolean;
    onClose: () => void;
}

type UpdateStatus = 'IDLE' | 'DOWNLOADING' | 'EXTRACTING' | 'INSTALLING' | 'COMPLETED' | 'ERROR';

interface ProgressPayload {
    progress: number;
    total: number;
    status: string;
}

export const UpdateOverlay: React.FC<UpdateOverlayProps> = ({ isVisible, updateData, isDarkMode, onClose }) => {
    const [status, setStatus] = useState<UpdateStatus>('IDLE');
    const [progress, setProgress] = useState(0);
    const [statusText, setStatusText] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [msiPath, setMsiPath] = useState<string | null>(null);

    useEffect(() => {
        if (isVisible) {
            // Reset state when opening
            setStatus('IDLE');
            setProgress(0);
            setStatusText('');
            setErrorMsg('');
            setMsiPath(null);
        }
    }, [isVisible]);

    useEffect(() => {
        // Listen for Rust progress events
        const unlisten = listen<ProgressPayload>('update-progress', (event) => {
            const { progress, total, status: serverStatus } = event.payload;

            if (serverStatus === 'downloading') {
                const percentage = total > 0 ? Math.round((progress / total) * 100) : 0;
                setProgress(percentage);
                setStatus('DOWNLOADING');
                setStatusText(`Downloading update... ${percentage}%`);
            } else if (serverStatus === 'extracting') {
                setStatus('EXTRACTING');
                setStatusText('Verifying & Extracting...');
                setProgress(100);
            } else if (serverStatus === 'installing') {
                setStatus('INSTALLING');
                setStatusText('Installing update...');
            } else if (serverStatus === 'done') {
                // Do nothing, wait for restart or close
            }
        });

        return () => {
            unlisten.then(f => f());
        };
    }, []);



    const handleStartUpdate = async () => {
        if (!updateData) return;

        try {
            setStatus('DOWNLOADING');
            setStatusText('Starting download...');

            // 1. Determine paths
            const cacheDir = await appCacheDir();
            const zipPath = await join(cacheDir, `update_${updateData.version}.zip`);

            // 2. Start Download
            await downloadUpdateV2(updateData.url, zipPath);

            // 3. Start Extraction
            setStatus('EXTRACTING');
            setStatusText('Verifying...');

            const extractedPath = await extractUpdateV2(zipPath);
            setMsiPath(extractedPath);

            // 4. Ready for Install
            setStatus('COMPLETED');

        } catch (error) {
            console.error('[UPDATE V2] Error:', error);
            setStatus('ERROR');
            setErrorMsg(error instanceof Error ? error.message : String(error));
        }
    };

    const handleRestart = async () => {
        if (!msiPath) {
            setErrorMsg("Update file not found.");
            setStatus('ERROR');
            return;
        }

        setStatus('INSTALLING');
        setStatusText('Starting installer...');

        await applyUpdateV2(msiPath);
    };

    if (!isVisible || !updateData) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md animate-fade-in transition-opacity duration-300">
            <div className={`w-[480px] p-1 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 scale-100 ${isDarkMode
                ? 'bg-[#1A1A1A] border border-white/10 shadow-black/50'
                : 'bg-[#EEEDEB] border border-black/10 shadow-xl'
                }`}>
                <div className={`rounded-xl p-6 ${isDarkMode ? 'bg-zinc-900/50' : 'bg-white/50'}`}>

                    {/* Header */}
                    <div className="flex items-start justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <div className={`p-3 rounded-full flex items-center justify-center ${isDarkMode ? 'bg-[#FF4B1F]/10 text-[#FF4B1F]' : 'bg-[#FF4B1F]/10 text-[#FF4B1F]'
                                }`}>
                                <ShieldCheck size={28} />
                            </div>
                            <div>
                                <h2 className={`text-lg font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                    Update Available
                                </h2>
                                <p className={`text-xs font-medium uppercase tracking-wider ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                                    Version {updateData.version} Ready
                                </p>
                            </div>
                        </div>
                        {status === 'IDLE' && (
                            <button
                                onClick={onClose}
                                className={`p-1.5 rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-zinc-500 hover:text-white' : 'hover:bg-black/5 text-zinc-400 hover:text-black'
                                    }`}
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>

                    {/* Content Area */}
                    <div className="mb-6">
                        {status === 'IDLE' ? (
                            <div className={`text-sm leading-relaxed p-4 rounded-lg border max-h-[200px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-[#111] border-white/5 text-zinc-300' : 'bg-white border-black/5 text-zinc-600'
                                }`}>
                                <div className="prose prose-sm prose-invert max-w-none">
                                    <p className="whitespace-pre-line font-medium">{updateData.notes || "No release notes provided."}</p>
                                </div>
                            </div>
                        ) : status === 'ERROR' ? (
                            <div className={`p-4 rounded-lg border flex items-start gap-3 ${isDarkMode ? 'bg-red-500/10 border-red-500/20 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
                                }`}>
                                <AlertCircle className="shrink-0 mt-0.5" size={18} />
                                <div>
                                    <p className="font-bold text-sm">Update Failed</p>
                                    <p className="text-xs mt-1 opacity-80">{errorMsg}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4 py-4">
                                {/* Status Icon Animation */}
                                <div className="flex justify-center mb-6">
                                    <div className="relative">
                                        <div className={`absolute inset-0 rounded-full animate-ping opacity-20 ${status === 'COMPLETED' ? 'bg-[#FF4B1F]' : 'bg-[#FF4B1F]'
                                            }`} />
                                        <div className={`relative z-10 p-4 rounded-full ${isDarkMode ? 'bg-[#FF4B1F]/10 text-[#FF4B1F]' : 'bg-[#FF4B1F]/10 text-[#FF4B1F]'
                                            }`}>
                                            {status === 'DOWNLOADING' && <Download size={32} className="animate-bounce" />}
                                            {status === 'EXTRACTING' && <Package size={32} className="animate-pulse" />}
                                            {status === 'INSTALLING' && <RefreshCw size={32} className="animate-spin" />}
                                            {status === 'COMPLETED' && <Power size={32} />}
                                        </div>
                                    </div>
                                </div>

                                {/* Progress Bar */}
                                {(status === 'DOWNLOADING' || status === 'EXTRACTING') && (
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest opacity-70">
                                            <span className={isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}>{statusText}</span>
                                            <span className={isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}>{progress}%</span>
                                        </div>
                                        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDarkMode ? 'bg-white/10' : 'bg-black/10'}`}>
                                            <div
                                                className="h-full bg-[#FF4B1F] transition-all duration-300 ease-out shadow-[0_0_10px_rgba(255,75,31,0.5)]"
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {status === 'INSTALLING' && (
                                    <div className="text-center">
                                        <p className={`text-sm font-bold uppercase tracking-widest animate-pulse ${isDarkMode ? 'text-zinc-300' : 'text-zinc-700'}`}>
                                            {statusText}
                                        </p>
                                        <p className="text-[10px] text-zinc-500 mt-2 font-medium">This may take a moment...</p>
                                    </div>
                                )}

                                {status === 'COMPLETED' && (
                                    <div className="text-center space-y-2">
                                        <p className={`text-lg font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                            Update Ready
                                        </p>
                                        <p className={`text-sm ${isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                                            Venscribe needs to restart to apply the update.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex justify-end gap-3">
                        {status === 'IDLE' && (
                            <>
                                <button
                                    onClick={onClose}
                                    className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${isDarkMode ? 'text-zinc-400 hover:text-white hover:bg-white/5' : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/5'
                                        }`}
                                >
                                    Later
                                </button>
                                <button
                                    onClick={handleStartUpdate}
                                    className={`px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-[#FF4B1F]/20 transition-transform active:scale-95 ${isDarkMode
                                        ? 'bg-[#FF4B1F] hover:bg-[#ff5d36]'
                                        : 'bg-[#FF4B1F] hover:bg-[#ff5d36]'
                                        }`}
                                >
                                    Update Now
                                </button>
                            </>
                        )}

                        {status === 'COMPLETED' && (
                            <button
                                onClick={handleRestart}
                                className={`w-full py-3 rounded-xl text-sm font-bold uppercase tracking-wider text-white shadow-lg shadow-[#FF4B1F]/20 transition-transform active:scale-95 animate-pulse ${isDarkMode
                                    ? 'bg-[#FF4B1F] hover:bg-[#ff5d36]'
                                    : 'bg-[#FF4B1F] hover:bg-[#ff5d36]'
                                    }`}
                            >
                                Restart Now
                            </button>
                        )}

                        {status === 'ERROR' && (
                            <button
                                onClick={onClose}
                                className={`px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-white bg-zinc-600 hover:bg-zinc-500`}
                            >
                                Close
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
