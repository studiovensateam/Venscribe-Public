import { Mic, Clock, Settings, Shield, User, PanelLeftClose, PanelLeftOpen, Cpu, Crown, Library } from 'lucide-react';
import { useState, useEffect } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { Tab } from "../../../core/types";
import Logo from '../../../shared_components/Logo';
import { useSystem } from '../../../core/hooks/useSystem';
import { useUserPlan } from '../../../core/hooks/useUserPlan';

interface NavigationProps {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    isDarkMode: boolean;
    isCollapsed: boolean;
    toggleCollapse: () => void;
}

const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab, isDarkMode, isCollapsed, toggleCollapse }) => {
    const { systemInfo } = useSystem();
    const { plan, isLoading: isPlanLoading } = useUserPlan();
    const [version, setVersion] = useState<string>('');

    useEffect(() => {
        getVersion().then(v => setVersion(v));
    }, []);

    const isPro = plan === 'pro';
    const navItems = [
        { id: Tab.MAIN, label: 'Transcription', icon: Mic },
        { id: Tab.HISTORY, label: 'History', icon: Clock },
        { id: Tab.MODELS, label: 'AI Models', icon: Library },
        { id: Tab.SETTINGS, label: 'Settings', icon: Settings },
        { id: Tab.ADVANCED, label: 'Account', icon: User },
        { id: Tab.PRIVACY, label: 'Privacy', icon: Shield },
    ];

    const displayGpu = systemInfo?.gpu || "Detecting GPU...";

    return (
        <div className="flex flex-col h-full relative w-full" role="navigation" aria-label="Main Navigation">

            {/* Header Section */}
            {/* Header Section */}
            <div
                data-tauri-drag-region
                className={`flex-none flex transition-all duration-500 cursor-default mb-10
                    ${isCollapsed ? 'flex-col items-center gap-10' : 'flex-row items-center justify-between'}
                `}
            >
                {/* LOGO & TITLE */}
                <div className={`flex items-center gap-3 transition-all duration-500 ${isCollapsed ? 'justify-center' : ''}`}>
                    <Logo
                        size={isCollapsed ? 48 : 38}
                        isDarkMode={isDarkMode}
                        className="transition-all duration-500"
                    />
                    <span className={`text-xl font-bold tracking-tight whitespace-nowrap transition-all duration-[400ms] ease-spring
                    ${isCollapsed
                            ? 'opacity-0 scale-90 translate-x-4 pointer-events-none w-0'
                            : 'opacity-100 translate-x-0'
                        } ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}
                        aria-hidden={isCollapsed}
                    >
                        Venscribe
                    </span>
                </div>

                {/* TOGGLE BUTTON */}
                <button
                    onClick={toggleCollapse}
                    data-tauri-no-drag
                    className={`transition-all duration-[400ms] ease-spring p-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF4B1F]
                    ${isDarkMode
                            ? 'text-zinc-500 hover:text-zinc-100 hover:bg-white/5'
                            : 'text-zinc-400 hover:text-zinc-900 hover:bg-black/5'
                        }
                `}
                    title={isCollapsed ? "Expand Menu" : "Minimize Menu"}
                    aria-label={isCollapsed ? "Expand Menu" : "Minimize Menu"}
                    aria-expanded={!isCollapsed}
                >
                    {isCollapsed ? <PanelLeftOpen size={22} aria-hidden="true" /> : <PanelLeftClose size={22} aria-hidden="true" />}
                </button>
            </div>

            {/* NAVIGATION ITEMS AREA */}
            <div className="relative flex-1">

                {/* EXPANDED LIST (Fades In/Out) */}
                <div
                    className={`absolute inset-0 transition-all duration-[400ms] ease-spring ${isCollapsed
                        ? 'opacity-0 translate-y-1 pointer-events-none'
                        : 'opacity-100 translate-y-0'
                        }`}
                    aria-hidden={isCollapsed}
                >
                    <h1 className={`text-3xl font-semibold leading-tight mb-2 ${isDarkMode ? 'text-zinc-100' : 'text-zinc-900'}`}>
                        Shaped by Your Voice, <br />
                        <span className={isDarkMode ? "text-zinc-400" : "text-zinc-600"}>Driven by AI</span>
                    </h1>

                    <div className={`flex items-center gap-3 mb-8 transition-all duration-500 ${isCollapsed ? 'opacity-0' : 'opacity-100'}`}>
                        {!isCollapsed && version && (
                            <span className="text-[10px] font-mono text-zinc-500 uppercase">v{version}</span>
                        )}
                        {/* Plan Badge Moved Here */}
                        {!isCollapsed && !isPlanLoading && (
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest flex items-center gap-1 ${isPro
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-orange-500/20'
                                : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                                }`}>
                                {isPro && <Crown size={10} />}
                                {isPro ? 'Pro' : 'Free'}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-3" role="tablist">
                        {navItems.map((item) => {
                            const isActive = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveTab(item.id)}
                                    role="tab"
                                    aria-selected={isActive}
                                    aria-controls={`panel-${item.id}`}
                                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-[300ms] border focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] ${isActive
                                        ? `border-transparent shadow-lg scale-105 ${isDarkMode ? 'bg-white text-zinc-900' : 'bg-[#EEEDEB] border-zinc-300 text-zinc-900'}`
                                        : `bg-transparent ${isDarkMode ? 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200' : 'border-zinc-300 text-zinc-700 hover:border-zinc-400 hover:text-zinc-900'}`
                                        }`}
                                    tabIndex={isCollapsed ? -1 : 0}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* COLLAPSED ICONS (Fades In/Out) */}
                <div
                    className={`absolute top-0 left-0 w-full flex flex-col items-center gap-6 transition-all duration-[400ms] ease-spring ${isCollapsed
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 pointer-events-none -translate-x-1'
                        }`}
                    aria-hidden={!isCollapsed}
                >
                    {navItems.map((item) => {
                        const isActive = activeTab === item.id;
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                title={item.label}
                                aria-label={item.label}
                                role="tab"
                                aria-selected={isActive}
                                className={`p-3 rounded-full transition-all duration-[300ms] group relative focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] ${isActive
                                    ? `shadow-lg scale-110 ${isDarkMode ? 'bg-white text-zinc-900' : 'bg-[#EEEDEB] text-zinc-900'}`
                                    : `${isDarkMode ? 'text-zinc-500 hover:text-zinc-200 hover:bg-white/5' : 'text-zinc-700 hover:text-zinc-900 hover:bg-black/5'}`
                                    }`}
                                tabIndex={!isCollapsed ? -1 : 0}
                            >
                                <Icon size={20} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* BOTTOM ACTION BUTTON */}
            <div className="w-full relative min-h-[50px] flex-none mt-auto">
                <button
                    aria-label={`GPU Status: ${displayGpu}`}
                    className={`absolute bottom-0 left-0 flex items-center gap-4 px-5 py-3 rounded-full transition-all duration-[400ms] ease-spring shadow-xl group w-full whitespace-nowrap overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] border ${isDarkMode
                        ? 'bg-[#1A1A1A] border-white/5 text-white hover:bg-zinc-800 shadow-black/20'
                        : 'bg-[#EEEDEB] border-black/15 text-zinc-900 hover:bg-zinc-50 shadow-lg shadow-black/5'
                        } ${isCollapsed ? 'opacity-0 translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
                        }`}
                    tabIndex={isCollapsed ? -1 : 0}
                >
                    <div className="w-2 h-2 rounded-full bg-[#FF4B1F] animate-pulse shrink-0" aria-hidden="true"></div>
                    <div className="text-left flex flex-col">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-zinc-500' : 'text-zinc-700'}`}>GPU</span>
                        <span className="text-sm font-bold leading-none truncate max-w-[150px] transition-colors">{displayGpu}</span>
                    </div>
                </button>

                {/* Collapsed Button */}
                <button
                    className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full flex items-center justify-center transition-all duration-[400ms] ease-spring shadow-lg hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#FF4B1F] border ${isDarkMode
                        ? 'bg-[#1A1A1A] border-white/10 text-white hover:bg-zinc-800 shadow-[inset_0_2px_4px_rgba(255,255,255,0.1),0_0_20px_rgba(255,75,31,0.15)]'
                        : 'bg-[#EEEDEB] border-black/15 text-zinc-900 hover:bg-zinc-50 shadow-lg shadow-black/5'
                        } ${isCollapsed ? 'opacity-100 scale-100 delay-150' : 'opacity-0 scale-50 pointer-events-none'
                        }`}
                    title={`GPU: ${displayGpu}`}
                    aria-label={`GPU Status: ${displayGpu}`}
                    tabIndex={!isCollapsed ? -1 : 0}
                >
                    {/* Inner crescent glow simulated with another div if needed, but inset shadow usually works */}
                    <Cpu size={20} className="text-[#FF4B1F]" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
};

export default Navigation;