import { apiPost } from '../api';

export const Logger = {
    error: async (location: string, message: string, details?: any) => {
        console.error(`[${location}] ${message}`, details);
        try {
            await apiPost('/system/log', {
                level: 'ERROR',
                source: 'frontend',
                location,
                message,
                details: details ? JSON.stringify(details) : undefined
            });
        } catch (e) {
            console.error("Failed to send log to backend", e);
        }
    },
    info: async (location: string, message: string) => {
        console.log(`[${location}] ${message}`);
        try {
            await apiPost('/system/log', {
                level: 'INFO',
                source: 'frontend',
                location,
                message
            });
        } catch (e) {
            // ignore
        }
    }
};
