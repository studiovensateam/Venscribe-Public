import React, { useState, useRef, useEffect } from 'react';
import { Copy, Trash2, Calendar, XCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import ModalConfirm from './ui/ModalConfirm';
import { HistoryEntry } from "../../../core/types";

interface TabHistoryProps {
    isDarkMode: boolean;
    entries: HistoryEntry[];
    onDelete: (id: string) => void;
}

const TabHistory: React.FC<TabHistoryProps> = ({ isDarkMode, entries, onDelete }) => {
    const [selectedDate, setSelectedDate] = useState<string>('');
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const [viewDate, setViewDate] = useState(new Date()); // Date for month being viewed
    const calendarRef = useRef<HTMLDivElement>(null);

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

    // Filter by date if selected
    const filteredEntries = selectedDate
        ? entries.filter(item => {
            const itemDate = new Date(item.timestamp).toISOString().split('T')[0];
            return itemDate === selectedDate;
        })
        : entries;

    // Format date and group by day
    const groupedHistory = filteredEntries.reduce((acc, item) => {
        const date = new Date(item.timestamp);
        const dateLabel = date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
        (acc[dateLabel] = acc[dateLabel] || []).push(item);
        return acc;
    }, {} as Record<string, HistoryEntry[]>);

    // Close calendar on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (calendarRef.current && !calendarRef.current.contains(event.target as Node)) {
                setIsCalendarOpen(false);
            }
        };
        if (isCalendarOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isCalendarOpen]);

    // Calendar logic
    const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

    const renderCalendar = () => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const days = daysInMonth(year, month);
        const firstDay = firstDayOfMonth(year, month);
        const today = new Date().toISOString().split('T')[0];

        const prevMonthDays = [];
        for (let i = 0; i < firstDay; i++) {
            prevMonthDays.push(<div key={`prev-${i}`} className="h-8 w-8" />);
        }

        const currentMonthDays = [];
        for (let day = 1; day <= days; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isSelected = selectedDate === dateStr;
            const isToday = today === dateStr;

            currentMonthDays.push(
                <button
                    key={day}
                    onClick={() => {
                        setSelectedDate(dateStr);
                        setIsCalendarOpen(false);
                    }}
                    className={`h-8 w-8 rounded-full text-[11px] font-medium transition-all flex items-center justify-center ${isSelected
                        ? 'bg-[#FF4B1F] text-white'
                        : isToday
                            ? 'border border-[#FF4B1F] text-[#FF4B1F]'
                            : isDarkMode ? 'hover:bg-white/10 text-zinc-300' : 'hover:bg-black/5 text-zinc-700'
                        }`}
                >
                    {day}
                </button>
            );
        }

        return [...prevMonthDays, ...currentMonthDays];
    };

    const changeMonth = (offset: number) => {
        const newDate = new Date(viewDate);
        newDate.setMonth(newDate.getMonth() + offset);
        setViewDate(newDate);
    };

    return (
        <div className="flex flex-col h-full" role="tabpanel" id="panel-HISTORY">
            {/* Standardized Header */}
            <div className="flex items-start justify-between gap-6 mb-6 pb-6 border-b border-white/5">
                <div className="space-y-1">
                    <h2 className={`text-3xl font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        Transcription <span className="text-[#FF4B1F]">History</span>
                    </h2>
                    <p className={`text-xs max-w-xl font-medium leading-tight transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-500'}`}>
                        Review and manage your local transcription logs.
                    </p>
                </div>

                <div className="flex items-center gap-3 pt-1">
                    {selectedDate && (
                        <button
                            onClick={() => setSelectedDate('')}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors ${isDarkMode ? 'bg-[#FF4B1F]/20 text-[#FF4B1F] hover:bg-[#FF4B1F]/30' : 'bg-[#FF4B1F]/10 text-[#FF4B1F] hover:bg-[#FF4B1F]/20'
                                }`}
                        >
                            <XCircle size={12} />
                            {new Date(selectedDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </button>
                    )}

                    <div className="relative" ref={calendarRef}>
                        <button
                            onClick={() => setIsCalendarOpen(!isCalendarOpen)}
                            className={`w-12 h-12 rounded-full transition-all duration-200 hover:scale-110 active:scale-95 flex items-center justify-center ${isDarkMode ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-black/5 hover:bg-black/10 text-zinc-800'
                                } ${isCalendarOpen || selectedDate ? 'text-[#FF4B1F]' : ''}`}
                            title="Filter by Date"
                        >
                            <Calendar size={22} aria-hidden="true" />
                        </button>

                        {/* Custom Calendar Popover */}
                        {isCalendarOpen && (
                            <div className={`absolute top-full right-0 mt-2 p-4 rounded-2xl border shadow-2xl z-50 w-64 animate-in fade-in slide-in-from-top-1 ${isDarkMode ? 'bg-[#1A1A1A] border-white/10' : 'bg-[#EEEDEB] border-black/5'
                                }`}>
                                <div className="flex items-center justify-between mb-4">
                                    <button onClick={() => changeMonth(-1)} className={`p-1 rounded-lg ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-black/5'}`}>
                                        <ChevronLeft size={16} />
                                    </button>
                                    <span className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-zinc-100' : 'text-zinc-800'}`}>
                                        {viewDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                                    </span>
                                    <button onClick={() => changeMonth(1)} className={`p-1 rounded-lg ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-black/5'}`}>
                                        <ChevronRight size={16} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-7 gap-1 text-center mb-1">
                                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                                        <span key={d} className="text-[10px] font-bold text-zinc-500">{d}</span>
                                    ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1">
                                    {renderCalendar()}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Scrollable List Section */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-6 custom-scrollbar">
                {filteredEntries.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center opacity-30 italic">
                        {selectedDate ? `No entries found for ${new Date(selectedDate).toLocaleDateString()}` : "No history yet. Start transcribing!"}
                    </div>
                ) : (
                    Object.entries(groupedHistory).map(([date, items]) => (
                        <div key={date}>
                            <div className={`py-2 text-xs font-bold uppercase tracking-wider mb-2 transition-colors ${isDarkMode ? 'text-zinc-500' : 'text-zinc-800'
                                }`}>
                                {date}
                            </div>
                            <ul className="space-y-3 p-0 m-0 list-none">
                                {items.map((item) => (
                                    <li
                                        key={item.id}
                                        className={`group relative p-4 rounded-xl border transition-all duration-200 hover:shadow-lg hover:scale-[1.01] cursor-default ${isDarkMode
                                            ? 'bg-[#1A1A1A] border-white/5 hover:border-white/10'
                                            : 'bg-[#EEEDEB] border-black/10 hover:border-black/20'
                                            }`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className={`text-xs font-mono px-2 py-0.5 rounded ${isDarkMode ? 'bg-white/5 text-zinc-400' : 'bg-black/5 text-zinc-700'
                                                }`}>
                                                {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>

                                        <p className={`text-sm leading-relaxed pr-16 line-clamp-2 ${isDarkMode ? 'text-zinc-300' : 'text-zinc-800'
                                            }`}>
                                            {item.text}
                                        </p>

                                        {/* Actions */}
                                        <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
                                            <button
                                                onClick={() => navigator.clipboard.writeText(item.text)}
                                                className={`p-1.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] ${isDarkMode ? 'hover:bg-white/10 text-zinc-400' : 'hover:bg-black/5 text-zinc-800'
                                                    }`}
                                                title="Copy Text"
                                                aria-label="Copy Transcript"
                                            >
                                                <Copy size={14} aria-hidden="true" />
                                            </button>
                                            <button
                                                onClick={() => openModal(
                                                    "Delete Transcript",
                                                    "Are you sure you want to delete this transcript? It cannot be recovered.",
                                                    () => onDelete(item.id),
                                                    "Delete",
                                                    true
                                                )}
                                                className={`p-1.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 hover:bg-red-500/10 text-red-500`}
                                                title="Delete"
                                                aria-label="Delete Transcript"
                                            >
                                                <Trash2 size={14} aria-hidden="true" />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))
                )}
            </div>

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
        </div>
    );
};

export default TabHistory;