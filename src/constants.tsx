// --- Version 4 Constants ---
// Real data is now fetched via hooks.
// Constants kept for Icons and Defaults.

export interface Shortcut {
    id: string;
    action: string;
    combo: string;
}

export const INITIAL_SHORTCUTS: Shortcut[] = [
    { id: 'start', action: 'Start Listening', combo: '`' },
    { id: 'pause', action: 'Pause Typing', combo: 'Cmd + Shift + P' },
    { id: 'mute', action: 'Mute Mic', combo: 'Cmd + Shift + M' },
    { id: 'open', action: 'Open Venscribe', combo: 'Option + Space' },
];



export const HARDWARE_INFO = {
    gpu: 'DETECTING...', // To be overwritten by real hook data
    cpu: 'System Optimized',
    isGpuMode: true,
};

// --- UI Kit Icons (Merged) ---
export const Icons = {
    Copy: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 256 256"><path d="M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z"></path></svg>
    ),
    Clear: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 256 256"><path d="M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z"></path></svg>
    ),
    Microphone: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" viewBox="0 0 256 256"><path d="M128,176a48.05,48.05,0,0,0,48-48V64a48,48,0,0,0-96,0v64A48.05,48.05,0,0,0,128,176ZM96,64a32,32,0,0,1,64,0v64a32,32,0,0,1-64,0ZM208,128a8,8,0,0,1-16,0,64,64,0,0,0-128,0,8,8,0,0,1-16,0,80.11,80.11,0,0,1,72-79.6V32a8,8,0,0,1,16,0V48.4A80.11,80.11,0,0,1,208,128Z"></path></svg>
    ),
    Record: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" viewBox="0 0 256 256">
            <path d="M128,24A8,8,0,0,1,136,32V224a8,8,0,0,1-16,0V32A8,8,0,0,1,128,24Zm40,32a8,8,0,0,1,8,8v128a8,8,0,0,1-16,0V64A8,8,0,0,1,168,56Zm-80,0a8,8,0,0,1,8,8v128a8,8,0,0,1-16,0V64A8,8,0,0,1,88,56Zm120,32a8,8,0,0,1,8,8v64a8,8,0,0,1-16,0V96A8,8,0,0,1,208,88ZM48,88a8,8,0,0,1,8,8v64a8,8,0,0,1-16,0V96A8,8,0,0,1,48,88Z"></path>
        </svg>
    ),
    Sun: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 256 256"><path d="M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"></path></svg>
    ),
    Moon: () => (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 256 256">
            <path d="M216.7,152.6A91.9,91.9,0,0,1,103.4,39.3h0A92,92,0,1,0,216.7,152.6Z"></path>
        </svg>
    ),
};
