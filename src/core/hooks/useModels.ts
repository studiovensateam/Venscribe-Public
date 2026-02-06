import { useState, useEffect } from 'react';
import { apiFetch, apiPost, apiDelete } from '../api';

// Keep Model interface separate or mapped to LLMModel from types.ts
export interface Model {
    id: string;
    name: string;
    status: 'installed' | 'available' | 'downloading' | 'active';
    size?: string; // Added to match LLMModel
    vram?: string; // Added to match LLMModel
    progress?: number;
    progress_details?: {
        current: number;
        total: number;
        percentage: number;
        speed?: string;
        size_str?: string;
        error?: string;
    };
}

export function useModels() {
    const [models, setModels] = useState<Model[]>([]);
    const [loading, setLoading] = useState(false);
    const [disconnected, setDisconnected] = useState(false);

    const fetchModels = async () => {
        try {
            const res = await apiFetch('/models');

            if (res.ok) {
                const data = await res.json();
                setModels(data);
                setDisconnected(false);
            } else {
                setDisconnected(true);
            }
        } catch (e) {
            setDisconnected(true);
        }
    };

    useEffect(() => {
        fetchModels();
        const interval = setInterval(fetchModels, 3000); // Poll for download progress
        return () => clearInterval(interval);
    }, []);

    const downloadModel = async (modelId: string) => {
        try {
            await apiPost('/models/download', { model_id: modelId });
            fetchModels(); // Refresh immediately
        } catch (e) {
            console.error("Download failed", e);
        }
    };

    const deleteModel = async (modelId: string) => {
        try {
            await apiDelete(`/models/${modelId}`);
            fetchModels();
        } catch (e) {
            console.error("Delete failed", e);
        }
    };

    const switchModel = async (modelId: string) => {
        setLoading(true);
        try {
            await apiPost('/engine/switch', { model_id: modelId });
            // You might want to refresh system info or health check here
        } catch (e) {
            console.error("Switch failed", e);
        } finally {
            setLoading(false);
        }
    };

    const cancelDownload = async (modelId: string) => {
        try {
            await apiPost(`/models/cancel/${modelId}`);
            fetchModels();
        } catch (e) {
            console.error("Cancel failed", e);
        }
    };

    return { models, loading, disconnected, downloadModel, deleteModel, switchModel, cancelDownload };
}
