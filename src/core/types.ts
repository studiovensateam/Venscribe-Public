export enum Tab {
    MAIN = 'MAIN',
    HISTORY = 'HISTORY',
    MODELS = 'MODELS',
    SETTINGS = 'SETTINGS',
    PRIVACY = 'PRIVACY',
    ADVANCED = 'ADVANCED',
    ACCOUNT = 'ACCOUNT'
}

export type Section = 'Main' | 'History' | 'Settings' | 'Account' | 'Advanced' | 'Privacy';

export interface HistoryEntry {
    id: string;
    timestamp: number;
    text: string;
    title: string;
}

export interface LLMModel {
    id: string; // Added ID matching backend
    name: string;
    size: string; // Display string e.g. "~500MB" or actual
    vram: string; // Display string
    status: 'installed' | 'available' | 'downloading' | 'active'; // Updated to include 'active'
    progress?: number;
}

export interface SystemInfo {
    cpu_usage: number;
    ram_usage: number;
    gpu: string;
    vram_used: string;
    vram_total: string;
    backend: string;
    platform: string;
}

export interface AudioDevice {
    id: number;
    name: string;
    channels: number;
    sample_rate: number;
}

export interface Shortcut {
    id: string;
    action: string;
    combo: string;
}
