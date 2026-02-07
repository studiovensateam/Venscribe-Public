import React, { useState, useEffect, useCallback } from 'react';
import { Tab } from '../../core/types';
import Navigation from './components/Navigation';
import TabMain from './components/TabMain';
import TabHistory from './components/TabHistory';
import TabSettings from './components/TabSettings';
import TabPrivacy from './components/TabPrivacy';
import TabAdvanced from './components/TabAdvanced';
import TabModels from './components/TabModels';
import { Minus, X, Sun, Moon } from 'lucide-react';
import { UpdateOverlay } from './components/UpdateOverlay';


import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { emit, listen } from '@tauri-apps/api/event';
import { register, unregister, unregisterAll } from '@tauri-apps/plugin-global-shortcut';
import { HistoryEntry } from '../../core/types';
import { useAudioRecorder } from '../../core/hooks/useAudioRecorder';

const App: React.FC = () => {
  // --- UI States ---
  const [activeTab, setActiveTab] = useState<Tab>(Tab.MAIN);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(true);

  // --- Auto-Updater Global State ---
  const [isUpdateOverlayVisible, setIsUpdateOverlayVisible] = useState(false);
  const [updateData, setUpdateData] = useState<{ version: string, notes: string, url: string } | null>(null);

  // V2 Update Check Logic (Global)
  const performUpdateCheck = useCallback(async (manual: boolean) => {
    try {
      console.log('[APP] Checking for updates (Global)...');




      const result = await invoke<{
        has_update: boolean;
        latest_version: string;
        notes: string;
        url: string;
      }>('check_for_updates_rust');

      console.log('[APP] Rust check result:', result);

      if (result.has_update) {
        setUpdateData({
          version: result.latest_version,
          notes: result.notes,
          url: result.url
        });
        setIsUpdateOverlayVisible(true);
      } else if (manual) {
        // Provide feedback to UI components
        emit('update-check-result', { found: false });
      }
    } catch (e) {
      console.error('[APP] Update check failed:', e);
      if (manual) emit('update-check-result', { found: false, error: String(e) });
    }
  }, []);

  // Sync tray "Check for Updates" event + Component Requests
  useEffect(() => {
    const unlistenTray = listen('check-for-updates-event', () => {
      performUpdateCheck(true);
    });
    const unlistenManual = listen('manual-update-check', () => {
      performUpdateCheck(true);
    });

    return () => {
      unlistenTray.then(f => f());
      unlistenManual.then(f => f());
    };
  }, [performUpdateCheck]);


  // --- Functional States ---
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [transcript, setTranscript] = useState("");
  const [isInjectionEnabled, setIsInjectionEnabled] = useState(true);
  const [mode, setMode] = useState<'dictation' | 'transcription'>('dictation');
  const [backendPort, setLocalBackendPort] = useState<number | undefined>(undefined);
  const [globalShortcut, setGlobalShortcut] = useState("Control+Space");
  const [modeShortcut, setModeShortcut] = useState("");

  // Premium Abstract Background - MED-001 FIX: Using local gradient instead of external URL
  const desktopBackground = "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)";

  // --- Persistence & Initialization ---
  useEffect(() => {
    const h = localStorage.getItem('verba_history');
    if (h) try { setHistory(JSON.parse(h)); } catch (e) { }

    const m = localStorage.getItem('verba_mode');
    if (m === 'transcription') setMode('transcription');

    const inj = localStorage.getItem('verba_inject');
    if (inj) setIsInjectionEnabled(inj === 'true');

    const nextShortcut = localStorage.getItem('verba_shortcut') || "Control+Space";
    setGlobalShortcut(nextShortcut);

    const nextModeShortcut = localStorage.getItem('verba_mode_shortcut') || "";
    setModeShortcut(nextModeShortcut);

    const theme = localStorage.getItem('verba_theme');
    const dark = theme ? theme === 'dark' : true;
    setIsDarkMode(dark);
    document.documentElement.classList.toggle('dark', dark);
    emit('theme-mode', dark ? 'dark' : 'light');

    // Set initial taskbar icon
    try { invoke('set_theme_icon', { isDark: dark }); } catch (e) { }
  }, []);

  // Update taskbar icon when theme changes
  useEffect(() => {
    invoke('set_theme_icon', { isDark: isDarkMode }).catch(() => { });
  }, [isDarkMode]);

  // HARDENING-003: Listen for dynamic backend port
  useEffect(() => {
    // 1. Check if port is already established (e.g., if we loaded late)
    invoke<number | null>('get_backend_port').then(port => {
      if (port) {
        console.log("Found existing backend port:", port);
        invoke('log_message', { level: 'INFO', message: `Frontend recovered port on mount: ${port}` });
        setLocalBackendPort(port);
        import('../../core/api').then(api => api.setBackendPort(port));
      }
    });

    // 2. Listen for future port changes (if any)
    const unlisten = listen('backend-port', (event: any) => {
      const port = event.payload as number;
      console.log("Frontend received backend port event:", port);
      invoke('log_message', { level: 'INFO', message: `Frontend received port event: ${port}` });
      setLocalBackendPort(port);
      // Dynamically update API base
      import('../../core/api').then(api => api.setBackendPort(port));
    });
    return () => { unlisten.then(f => f()); };
  }, []);

  // Sync tray "Check for Updates" event
  useEffect(() => {
    const unlisten = listen('check-for-updates-event', () => {
      performUpdateCheck(true);
    });
    return () => { unlisten.then(f => f()); };
  }, [performUpdateCheck]);

  // AUTO-UPDATE: Check for updates on mount and every 4 hours
  useEffect(() => {
    // Initial silent check
    const silentCheck = () => {
      performUpdateCheck(false);
    };

    // Run 5 seconds after mount
    const timer = setTimeout(silentCheck, 5000);

    // Periodic check every 4 hours
    const interval = setInterval(silentCheck, 4 * 60 * 60 * 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [performUpdateCheck]);

  // --- Transcription Logic ---
  // BUG-005 FIX: Use Ref to ensure we catch the latest transcript state during closures
  const transcriptRef = React.useRef("");

  // Update ref when state changes
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const handleTranscription = useCallback(async (text: string, isFinal: boolean) => {
    if (isFinal) {
      const segment = text + " ";
      setTranscript(prev => {
        const newVal = prev + segment;
        transcriptRef.current = newVal;
        return newVal;
      });
      if (isInjectionEnabled) {
        try { await invoke('inject_text', { text: segment }); } catch (e) { }
      }
    }
  }, [isInjectionEnabled]);



  const recorder = useAudioRecorder({ onTranscription: handleTranscription, backendPort });

  // Sync volume to overlay (Throttled to prevents freeze)
  const lastVolumeEmit = React.useRef(0);
  useEffect(() => {
    const now = Date.now();
    if (now - lastVolumeEmit.current > 50) { // Limit to ~20fps
      emit('audio-volume', recorder.volume);
      lastVolumeEmit.current = now;
    }
  }, [recorder.volume]);

  // Sync recording status to overlay automatically
  useEffect(() => {
    emit('recording-status', recorder.isRecording);
  }, [recorder.isRecording]);

  // Sync mode to overlay when it changes elsewhere
  useEffect(() => {
    emit('transcription-mode', mode);
  }, [mode]);

  const handleToggleRecording = useCallback(async () => {
    if (recorder.isRecording) {
      recorder.stopRecording();
    } else {
      setTranscript("");
      transcriptRef.current = "";
      recorder.startRecording(mode);
    }
  }, [recorder.isRecording, recorder.startRecording, recorder.stopRecording, mode]);

  // Reactive History Saving - MED-008 FIX: Wait for recording to stop before saving
  const wasRecordingRef = React.useRef(false);
  useEffect(() => {
    // Detect transition from Recording -> Stopped
    if (wasRecordingRef.current && !recorder.isRecording) {
      const finalTranscript = transcriptRef.current.trim();
      if (finalTranscript) {

        setHistory(prev => {
          const entry: HistoryEntry = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            text: finalTranscript,
            title: finalTranscript.split(' ').slice(0, 5).join(' ') + "..."
          };
          const updated = [entry, ...prev];
          localStorage.setItem('verba_history', JSON.stringify(updated));
          return updated;
        });
      }
    }
    wasRecordingRef.current = recorder.isRecording;
  }, [recorder.isRecording]);

  // Global Key Listener
  useEffect(() => {
    const handleToggle = () => handleToggleRecording();
    document.addEventListener('toggle-recording', handleToggle);
    return () => document.removeEventListener('toggle-recording', handleToggle);
  }, [handleToggleRecording]);

  // Global Shortcut Registration
  const lastShortcutRef = React.useRef<string | null>(null);
  useEffect(() => {
    let active = true;

    const setup = async () => {
      try {
        // 1. Explicitly unregister the LAST known shortcut if it exists
        if (lastShortcutRef.current) {
          try {
            await unregister(lastShortcutRef.current);

          } catch (e) {
            // Might already be unregistered or not exist
          }
        }

        // 2. Safety sweep
        await unregisterAll();

        if (!active) return;

        // 3. TINY DELAY to allow OS to release the hook
        await new Promise(resolve => setTimeout(resolve, 50));

        if (!active) return;

        // 4. Register NEW shortcut
        await register(globalShortcut, (event) => {
          if (event.state === 'Pressed') {
            document.dispatchEvent(new CustomEvent('toggle-recording'));
          }
        });

        lastShortcutRef.current = globalShortcut;

      } catch (e) {
        console.error(`FAILED: Shortcut registration for ${globalShortcut}:`, e);
      }
    };

    setup();

    return () => {
      active = false;
      if (lastShortcutRef.current) {
        unregister(lastShortcutRef.current).catch(() => { });
      }
      unregisterAll().catch(() => { });
    };
  }, [globalShortcut]);

  // Mode Switch Shortcut Registration
  const lastModeShortcutRef = React.useRef<string | null>(null);
  useEffect(() => {
    let active = true;

    const setup = async () => {
      if (!modeShortcut) {
        if (lastModeShortcutRef.current) {
          try { await unregister(lastModeShortcutRef.current); } catch (e) { }
          lastModeShortcutRef.current = null;
        }
        return;
      }

      try {
        if (lastModeShortcutRef.current) {
          try { await unregister(lastModeShortcutRef.current); } catch (e) { }
        }

        await new Promise(resolve => setTimeout(resolve, 50));
        if (!active) return;

        await register(modeShortcut, (event) => {
          if (event.state === 'Pressed') {
            document.dispatchEvent(new CustomEvent('toggle-mode'));
          }
        });

        lastModeShortcutRef.current = modeShortcut;

      } catch (e) {
        console.error(`FAILED: Mode shortcut registration for ${modeShortcut}:`, e);
      }
    };

    setup();

    return () => {
      active = false;
      if (lastModeShortcutRef.current) {
        unregister(lastModeShortcutRef.current).catch(() => { });
      }
    };
  }, [modeShortcut]);

  // Global Mode Toggle Listener
  useEffect(() => {
    const handleModeToggle = () => {
      setMode(prev => {
        const next = prev === 'dictation' ? 'transcription' : 'dictation';
        emit('switch-mode-event', next); // Syncs with overlay and backend via existing listener
        // But the listener updates `mode` state too, so we might double-set, but React handles that.
        // Actually, emit('switch-mode-event') is listened to by the *same component* in useEffect below...
        // Wait, the useEffect [204-211] listens to 'switch-mode-event' and calls setMode.
        // So we should just emit here? Or just setMode?
        // The overlay emits 'switch_mode' (backend invoke) -> backend emits 'switch-mode-event'.
        // So hitting the shortcut should just call the backend invoke to keep it consistent.
        invoke('switch_mode', { mode: next }).catch(console.error);
        return prev; // We let the event listener update the state
      });
    };
    document.addEventListener('toggle-mode', handleModeToggle);
    return () => document.removeEventListener('toggle-mode', handleModeToggle);
  }, []);

  // Sync mode from overlay
  useEffect(() => {
    const unlisten = listen('switch-mode-event', (event: any) => {
      setMode(event.payload as any);
      localStorage.setItem('verba_mode', event.payload);
      recorder.switchMode(event.payload);
    });
    return () => { unlisten.then(f => f()); };
  }, [recorder.switchMode]);

  // Sync mode to backend when changed in main UI
  useEffect(() => {
    if (recorder.isRecording) {
      recorder.switchMode(mode);
    }
  }, [mode, recorder.isRecording, recorder.switchMode]);

  // --- UI Handlers ---
  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    localStorage.setItem('verba_theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', next);
    emit('theme-mode', next ? 'dark' : 'light');
  };



  return (
    <div className="relative w-screen h-screen p-2 overflow-hidden isolation-isolate">
      <div
        style={{ width: isSidebarCollapsed ? '584px' : '1034px' }}
        className={`h-full flex transition-all duration-[400ms] ease-spring backdrop-blur-[100px] border-2 rounded-[32px] overflow-hidden ${isDarkMode
          ? 'bg-black/90 border-white/20'
          : 'bg-[#EEEDEB]/90 border-black/10'
          }`}
      >

        <div
          className={`absolute inset-0 bg-cover bg-center pointer-events-none transition-opacity duration-500 ${isDarkMode ? 'opacity-20 mix-blend-overlay' : 'opacity-10 mix-blend-overlay'
            }`}
          style={{ backgroundImage: desktopBackground, filter: 'blur(40px) saturate(150%)' }}
        />

        <div className={`absolute inset-0 pointer-events-none ${isDarkMode
          ? 'bg-gradient-to-br from-black/40 via-transparent to-black/60'
          : 'bg-gradient-to-br from-[#EEEDEB]/40 via-transparent to-[#EEEDEB]/20'
          }`}></div>

        {/* LEFT PANEL: Navigation */}
        <aside
          className={`flex flex-col relative z-50 transition-all duration-[400ms] ease-spring overflow-hidden ${isSidebarCollapsed ? 'w-[100px]' : 'w-[320px]'
            } ${isDarkMode
              ? 'border-r border-white/5 bg-black/20'
              : 'border-r border-black/10 bg-white/80'
            }`}
        >
          <div className={`h-full flex flex-col ${isSidebarCollapsed ? 'px-2 py-8' : 'p-8'}`}>
            <Navigation
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              isDarkMode={isDarkMode}
              isCollapsed={isSidebarCollapsed}
              toggleCollapse={async () => {
                const isExpanding = isSidebarCollapsed;
                const nextState = !isSidebarCollapsed;

                // Expanding: Resize window FIRST, then let UI expand into it
                if (isExpanding) {
                  try { await invoke('set_window_width', { width: 1050.0 }); } catch (e) { }
                  setIsSidebarCollapsed(nextState);
                } else {
                  // Collapsing: Shrink UI first, wait for transition, then shrink window boundary
                  setIsSidebarCollapsed(nextState);
                  setTimeout(async () => {
                    try { await invoke('set_window_width', { width: 600.0 }); } catch (e) { }
                  }, 400); // Matches transition duration
                }
              }}
            />
          </div>
        </aside>

        {/* RIGHT PANEL: Main Content */}
        <main
          className={`flex-1 relative flex flex-col z-50 transition-colors duration-500 min-w-0 ${isDarkMode ? 'bg-[#0A0A0A]/80 text-white' : 'bg-white/80 text-zinc-900'
            }`}
        >
          {/* LOCAL DRAG HANDLE - Top area of main content (avoiding buttons) */}
          <div
            data-tauri-drag-region
            onMouseDown={async (e) => { if (e.button === 0) try { await invoke('start_drag'); } catch (e) { } }}
            className="absolute top-0 left-0 right-24 h-16 z-0 cursor-default"
          />
          {/* Window Controls */}
          <div className="absolute top-6 right-6 flex items-center gap-3 z-[1001]">
            <button
              onClick={toggleDarkMode}
              data-tauri-no-drag
              className={`p-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] ${isDarkMode
                ? 'hover:bg-white/10 text-zinc-400 hover:text-yellow-300'
                : 'hover:bg-black/5 text-zinc-900 hover:text-[#FF4B1F]'
                }`}
              aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDarkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
            <button
              onClick={async () => { try { await getCurrentWindow().minimize(); } catch (e) { console.error(e); } }}
              data-tauri-no-drag
              className={`p-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] ${isDarkMode
                ? 'hover:bg-white/10 text-zinc-400 hover:text-white'
                : 'hover:bg-black/5 text-zinc-900 hover:text-black'
                }`}
              aria-label="Minimize Window"
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <button
              onClick={() => getCurrentWindow().close()}
              data-tauri-no-drag
              className={`p-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 ${isDarkMode
                ? 'hover:bg-red-500/20 text-zinc-400 hover:text-red-500'
                : 'hover:bg-red-500/10 text-zinc-900 hover:text-red-600'
                }`}
              aria-label="Close Window"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div
            key={activeTab}
            className="flex-1 overflow-hidden px-6 pt-20 pb-8 flex flex-col origin-left transition-all duration-[400ms] ease-spring"
          >
            {activeTab === Tab.MAIN && (
              <TabMain
                isDarkMode={isDarkMode}
                recorder={recorder}
                transcript={transcript}
                mode={mode}
                setMode={setMode}
                onToggleRecording={handleToggleRecording}
                backendPort={backendPort}
              />
            )}
            {activeTab === Tab.HISTORY && (
              <TabHistory
                isDarkMode={isDarkMode}
                entries={history}
                onDelete={(id) => {
                  const next = history.filter(x => x.id !== id);
                  setHistory(next);
                  localStorage.setItem('verba_history', JSON.stringify(next));
                }}
              />
            )}
            {activeTab === Tab.MODELS && (
              <TabModels isDarkMode={isDarkMode} isCollapsed={isSidebarCollapsed} />
            )}
            {activeTab === Tab.SETTINGS && (
              <TabSettings
                isDarkMode={isDarkMode}
                isInjectionEnabled={isInjectionEnabled}
                toggleInjection={() => {
                  const next = !isInjectionEnabled;
                  setIsInjectionEnabled(next);
                  localStorage.setItem('verba_inject', String(next));
                }}
                globalShortcut={globalShortcut}
                onShortcutChange={(newVal) => {
                  setGlobalShortcut(newVal);
                  localStorage.setItem('verba_shortcut', newVal);
                }}
                modeShortcut={modeShortcut}
                onModeShortcutChange={(newVal) => {
                  setModeShortcut(newVal);
                  localStorage.setItem('verba_mode_shortcut', newVal);
                }}
              />
            )}
            {activeTab === Tab.PRIVACY && <TabPrivacy isDarkMode={isDarkMode} />}
            {activeTab === Tab.ADVANCED && (
              <TabAdvanced
                isDarkMode={isDarkMode}
                onClearHistory={() => {
                  setHistory([]);
                  localStorage.removeItem('verba_history');
                }}
                history={history}
                onResetApp={async () => {
                  try {
                    const { apiPost } = await import('../../core/api');
                    await apiPost('/models/reset');
                  } catch (e) {
                    console.error("Failed to reset models", e);
                  }
                  localStorage.clear();
                  window.location.reload();
                }}
              />
            )}
            <div className={`mt-auto pt-4 text-center text-[10px] font-medium tracking-widest uppercase ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
              © Studio Vensa
            </div>
          </div>
        </main>
      </div>
      <UpdateOverlay
        isVisible={isUpdateOverlayVisible}
        updateData={updateData}
        isDarkMode={isDarkMode}
        onClose={() => setIsUpdateOverlayVisible(false)}
      />
    </div>
  );
};

export default App;