import React, { useState, useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { getAllWindows, getCurrentWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';

const PillOverlay: React.FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [mode, setMode] = useState<'dictation' | 'transcription'>('dictation');
    const [volume, setVolume] = useState(0);
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [isDragging, setIsDragging] = useState(false);

    // Hover Logic
    const [isHovered, setIsHovered] = useState(false);
    const hoverTimeout = useRef<any>(null);

    const isExpanded = isRecording || isHovered;

    // Click-through: Enable by default, disable when interacting
    useEffect(() => {
        const win = getCurrentWindow();

        // Prevent browser artifacts
        const preventNative = (e: Event) => e.preventDefault();
        window.addEventListener('contextmenu', preventNative);

        if (isHovered || isRecording) {
            win.setIgnoreCursorEvents(false).catch(console.error);
        } else {
            win.setIgnoreCursorEvents(true).catch(console.error);
        }

        return () => window.removeEventListener('contextmenu', preventNative);
    }, [isHovered, isRecording]);

    const handleMouseEnter = () => {
        if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
        setIsHovered(true);
    };

    const handleMouseLeave = () => {
        hoverTimeout.current = setTimeout(() => {
            setIsHovered(false);
        }, 300);
    };

    // Sync with main app state
    useEffect(() => {
        const unlistenRec = listen('recording-status', (event: any) => {
            setIsRecording(event.payload);
            // If we start recording, force hover off to ensure clean transition
            if (event.payload) setIsHovered(false);
        });
        const unlistenMode = listen('transcription-mode', (event: any) => {
            setMode(event.payload);
        });
        const unlistenVolume = listen('audio-volume', (event: any) => {
            setVolume(event.payload);
        });
        const unlistenTheme = listen('theme-mode', (event: any) => {
            const dark = event.payload === 'dark';
            setIsDarkMode(dark);
            document.documentElement.classList.toggle('dark', dark);
        });

        const savedTheme = localStorage.getItem('verba_theme');
        if (savedTheme) {
            const dark = savedTheme === 'dark';
            setIsDarkMode(dark);
            document.documentElement.classList.toggle('dark', dark);
        }

        return () => {
            unlistenRec.then(f => f());
            unlistenMode.then(f => f());
            unlistenVolume.then(f => f());
            unlistenTheme.then(f => f());
        };
    }, []);

    const toggleMode = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const nextMode = mode === 'dictation' ? 'transcription' : 'dictation';
        try {
            await invoke('switch_mode', { mode: nextMode });
        } catch (err) {
            console.error("Failed to switch mode from pill", err);
        }
    };

    const handleRestore = async () => {
        const windows = await getAllWindows();
        const main = windows.find(w => w.label === 'main');
        if (main) {
            await main.unminimize();
            await main.setFocus();
        }
    };

    const handleDrag = (e: React.MouseEvent) => {
        if (e.button === 0) {
            setIsDragging(true);
            invoke('start_drag').catch(console.error);
            const handleMouseUp = () => {
                setIsDragging(false);
                window.removeEventListener('mouseup', handleMouseUp);
            };
            window.addEventListener('mouseup', handleMouseUp);
        }
    };

    return (
        <div
            className={`w-full h-full flex items-center justify-center pointer-events-none ${isDarkMode ? 'dark' : ''}`}
        >
            {/* Outer Capsule Container */}
            <div
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                onMouseDown={handleDrag}
                onClick={isRecording ? undefined : handleRestore}
                className={`
                    pointer-events-auto flex items-center justify-center rounded-full shadow-2xl transition-all duration-700 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]
                    ${isDragging ? 'cursor-grabbing opacity-90 scale-95' : 'cursor-grab'}
                    ${isDarkMode ? 'bg-black/80 border border-white/20' : 'bg-[#EEEDEB]/80 border border-black/15'}
                    backdrop-blur-xl
                    ${isHovered && !isRecording ? 'ring-2 ring-white/5' : ''}
                `}
                style={{
                    width: isExpanded ? 'auto' : '30px',
                    height: isExpanded ? '42px' : '16px',
                    paddingLeft: isExpanded ? '18px' : '0',
                    paddingRight: isExpanded ? '18px' : '0',
                }}
            >
                {isRecording ? (
                    <div className="flex items-center justify-center gap-3 animate-in fade-in zoom-in-95 duration-500">
                        {/* Recording: Pulsing Red Light + Waveform */}
                        <div className="w-2.5 h-2.5 rounded-full bg-[#FF4B1F] shadow-[0_0_8px_rgba(255,75,31,0.6)] animate-pulse" />
                        <div className={`h-6 px-3 rounded-full flex items-center justify-center min-w-[64px] border transition-colors ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-black/5 border-black/10'}`}>
                            <WaveformVisualizer volume={volume} isRecording={isRecording} isDarkMode={isDarkMode} />
                        </div>
                    </div>
                ) : isHovered ? (
                    <div className="flex items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {/* Hovered: Toggle Button + Mode Text */}
                        <span
                            onClick={toggleMode}
                            className={`
                                text-[12px] font-black tracking-[0.25em] uppercase transition-all cursor-pointer hover:opacity-70 active:scale-95 select-none
                                ${isDarkMode ? 'text-white' : 'text-zinc-900'}
                            `}
                        >
                            {mode}
                        </span>
                    </div>
                ) : (
                    /* IDLE STATE: Pill Shape + Orange Center Dot */
                    <div className="flex items-center justify-center gap-[2.5px] animate-in fade-in zoom-in-90 duration-500">
                        <div className={`w-[2px] h-[2px] rounded-full ${isDarkMode ? 'bg-white/30' : 'bg-black/30'}`} />
                        <div className="w-[4px] h-[4px] rounded-full bg-[#FF4B1F] shadow-[0_0_4px_rgba(255,75,31,0.5)]" />
                        <div className={`w-[2px] h-[2px] rounded-full ${isDarkMode ? 'bg-white/30' : 'bg-black/30'}`} />
                    </div>
                )}
            </div>
        </div >
    );
};

const WaveformVisualizer: React.FC<{ volume: number, isRecording: boolean, isDarkMode: boolean }> = ({ volume, isRecording, isDarkMode }) => {
    const [smoothVol, setSmoothVol] = useState(0);

    // Enhanced smoothing for fluid motion
    useEffect(() => {
        let animationFrame: number;
        const animate = () => {
            setSmoothVol(prev => {
                const diff = volume - prev;
                // Faster attack (0.12) for responsiveness, slower decay (0.05) for smoothness
                const speed = diff > 0 ? 0.12 : 0.05;
                return prev + diff * speed;
            });
            animationFrame = requestAnimationFrame(animate);
        };
        animationFrame = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrame);
    }, [volume]);

    // 9-bar symmetric "Mirror" layout for premium look
    const bars = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    // Scale: Small -> Large -> Peak -> Large -> Small
    const baseHeights = [8, 16, 28, 45, 60, 45, 28, 16, 8];

    return (
        <div className="flex items-center gap-[3px] h-full justify-center">
            {bars.map((i) => {
                // Dynamic multiplier based on smoothed volume
                const multiplier = isRecording ? (0.3 + smoothVol * 1.2) : 0.2;

                // Calculate target height with safety caps
                let h = baseHeights[i] * 0.4 * multiplier;
                h = Math.max(3, h);  // Min height 3px
                h = Math.min(24, h); // Max height 24px (container is h-6 approx)

                return (
                    <div
                        key={i}
                        className={`
                            w-[3px] rounded-full transition-all duration-75 ease-linear
                            ${isRecording
                                ? 'bg-gradient-to-t from-[#FF4B1F] to-[#FF8C37] opacity-100'
                                : (isDarkMode ? 'bg-white/20' : 'bg-black/20')
                            }
                        `}
                        style={{
                            height: `${h}px`,
                            opacity: isRecording ? 1 : 0.3,
                            // Glow effect for center bars when loud
                            boxShadow: (isRecording && smoothVol > 0.4 && (i > 2 && i < 6))
                                ? `0 0 ${smoothVol * 4}px rgba(255, 75, 31, 0.5)`
                                : 'none'
                        }}
                    />
                );
            })}
        </div>
    );
};

export default PillOverlay;
