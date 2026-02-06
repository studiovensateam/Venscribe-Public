import { useState, useEffect } from 'react';
import { apiGet, apiPost } from '../api';

export interface SystemInfo {
    cpu_usage: number;
    ram_usage: number;
    gpu: string;
    vram_used: string;
    vram_total: string;
    vram_total_mb: number;
    backend: string;
    platform: string;
    active_device_id: number;
}

interface StorageModel {
    id: string;
    name: string;
    size_bytes: number;
    size_str: string;
}

interface StorageInfo {
    total_bytes: number;
    total_str: string;
    models: StorageModel[];
}

export interface AudioDevice {
    id: number;
    name: string;
    channels: number;
}

export function useSystem() {
    const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
    const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
    const [activeDevice, setActiveDevice] = useState<number | null>(null);
    const [currentLanguage, setCurrentLanguage] = useState<string>("en");
    const [supportedLanguages, setSupportedLanguages] = useState<Record<string, string>>({});
    const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);

    const fetchInfo = async () => {
        try {
            const data = await apiGet('/system');
            setSystemInfo(data);
        } catch (e) {
            console.error("Failed to fetch system info", e);
        }
    };

    const fetchLang = async () => {
        try {
            const data = await apiGet('/language');
            setCurrentLanguage(data.language);
            setSupportedLanguages(data.languages || {});
        } catch (e) {
            console.error("Failed to fetch language settings", e);
        }
    };

    const fetchStorage = async () => {
        try {
            const data = await apiGet('/models/storage');
            setStorageInfo(data);
        } catch (e) {
            console.error("Failed to fetch storage info", e);
        }
    };

    useEffect(() => {
        // Initial fetch of everything
        fetchInfo();
        fetchLang();
        fetchStorage();

        // Interval only for volatile system info
        const interval = setInterval(() => {
            fetchInfo();
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const fetchStatic = async () => {
            await fetchLang();
            await fetchStorage();
        };
        fetchStatic();
    }, []);

    useEffect(() => {
        const fetchDevices = async () => {
            try {
                const data = await apiGet('/audio/devices');
                if (Array.isArray(data)) {
                    setAudioDevices(data);
                } else {
                    console.error("Expected array for /audio/devices, got:", data);
                    setAudioDevices([]);
                }
                if (data.length > 0 && activeDevice === null) {
                    // Default to first if not set (or match logic)
                    // Ideally we check if there's a stored preference
                }
            } catch (e) {
                console.error("Failed to fetch audio devices", e);
                setAudioDevices([]); // Resilience: fallback to empty array
            }
        };
        fetchDevices();
    }, []);

    const setInputDevice = async (id: number) => {
        try {
            await apiPost('/audio/config', { device_id: id });
            setActiveDevice(id);
        } catch (e) {
            console.error("Failed to set audio device", e);
        }
    };

    const setLanguage = async (lang: string) => {
        try {
            const data = await apiPost('/language', { language: lang });
            if (data.status === 'success') {
                setCurrentLanguage(data.language);
            }
        } catch (e) {
            console.error("Failed to set language", e);
        }
    };

    return {
        systemInfo,
        audioDevices,
        activeDevice,
        setInputDevice,
        currentLanguage,
        supportedLanguages,
        setLanguage,
        storageInfo
    };
}
