import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ModalConfirmProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDanger?: boolean;
    isDarkMode: boolean;
}

const ModalConfirm: React.FC<ModalConfirmProps> = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmText = "Confirm",
    cancelText = "Cancel",
    isDanger = false,
    isDarkMode
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal Card */}
            <div className={`
                relative w-full max-w-sm rounded-2xl shadow-2xl scale-100 animate-in fade-in zoom-in-95 duration-200
                ${isDarkMode ? 'bg-[#1A1A1A] border border-white/10' : 'bg-white border border-black/10'}
            `}>
                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div className={`
                            p-3 rounded-full shrink-0
                            ${isDanger
                                ? (isDarkMode ? 'bg-red-500/10 text-red-500' : 'bg-red-50 text-red-600')
                                : (isDarkMode ? 'bg-[#FF4B1F]/10 text-[#FF4B1F]' : 'bg-orange-50 text-[#FF4B1F]')}
                        `}>
                            <AlertTriangle size={24} />
                        </div>
                        <div className="flex-1">
                            <h3 className={`text-lg font-bold mb-2 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                {title}
                            </h3>
                            <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                                {message}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className={`p-1 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-white/10 text-zinc-500 hover:text-white' : 'hover:bg-black/5 text-zinc-400 hover:text-black'}`}
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex gap-3 justify-end mt-8">
                        <button
                            onClick={onClose}
                            className={`
                                px-4 py-2 rounded-xl text-sm font-bold transition-colors
                                ${isDarkMode
                                    ? 'bg-white/5 hover:bg-white/10 text-white'
                                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-900'}
                            `}
                        >
                            {cancelText}
                        </button>
                        <button
                            onClick={() => {
                                onConfirm();
                                onClose();
                            }}
                            className={`
                                px-4 py-2 rounded-xl text-sm font-bold shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]
                                ${isDanger
                                    ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/20'
                                    : 'bg-[#FF4B1F] hover:bg-[#FF8C37] text-white shadow-orange-500/30'}
                            `}
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ModalConfirm;
