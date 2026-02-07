import { useState, useRef, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';



interface UseAudioRecorderProps {
    onTranscription: (text: string, isFinal: boolean) => void;
    backendPort?: number;
}

export function useAudioRecorder({ onTranscription, backendPort }: UseAudioRecorderProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [isConnected, setIsConnected] = useState(false);
    const [volume, setVolume] = useState(0);

    const socketRef = useRef<WebSocket | null>(null);
    const onTranscriptionRef = useRef(onTranscription);
    const retryCountRef = useRef(0); // MED-005 FIX: Track retry attempts
    const maxRetries = 10; // Maximum retry attempts before giving up

    // Keep callback ref up to date without triggering reconnects
    useEffect(() => {
        onTranscriptionRef.current = onTranscription;
    }, [onTranscription]);

    const connect = useCallback(() => {
        if (socketRef.current?.readyState === WebSocket.OPEN) return;

        // BUG-006 FIX: Default to 8009 if backendPort is undefined (Manual Dev Mode)
        const port = backendPort || 8009;
        const wsUrl = `ws://127.0.0.1:${port}/ws/transcribe`;

        invoke('log_message', { level: 'INFO', message: `Attempting WS connection to: ${wsUrl}` });

        let ws: WebSocket;
        try {
            ws = new WebSocket(wsUrl);
        } catch (e) {
            invoke('log_message', { level: 'ERROR', message: `Sync WS failure for ${wsUrl}: ${e}` });
            handleRetry();
            return;
        }

        // Log state immediately and after a short delay
        invoke('log_message', { level: 'INFO', message: `WS created. Initial readyState: ${ws.readyState}` });

        const connectionTimeout = setTimeout(() => {
            if (ws.readyState === WebSocket.CONNECTING) {
                invoke('log_message', { level: 'WARN', message: `WS still CONNECTING after 3s for ${wsUrl} - forcing close and retry` });
                ws.close();
                // onclose will handle retry
            } else if (ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
                invoke('log_message', { level: 'WARN', message: `WS is CLOSED/CLOSING after 3s for ${wsUrl} without calling onclose? triggering retry.` });
                handleRetry();
            }
        }, 3000);

        function handleRetry() {
            if (retryCountRef.current < maxRetries) {
                const backoffMs = Math.min(30000, 1000 * Math.pow(2, retryCountRef.current));
                const jitter = Math.random() * 1000;
                retryCountRef.current++;
                invoke('log_message', { level: 'INFO', message: `Scheduling WS retry #${retryCountRef.current} in ${Math.round(backoffMs + jitter)}ms` });
                setTimeout(connect, backoffMs + jitter);
            }
        }

        ws.onopen = () => {
            clearTimeout(connectionTimeout);
            invoke('log_message', { level: 'INFO', message: `WebSocket connected to ${wsUrl}` });
            setIsConnected(true);
            retryCountRef.current = 0; // Reset retry count on successful connection
        };

        ws.onclose = (event) => {
            clearTimeout(connectionTimeout);
            invoke('log_message', { level: 'INFO', message: `WebSocket closed: code=${event.code}, reason=${event.reason}, wasClean=${event.wasClean}` });
            setIsConnected(false);
            handleRetry();
        };

        ws.onerror = (error) => {
            clearTimeout(connectionTimeout);
            console.error("WebSocket Error:", error);
            invoke('log_message', { level: 'ERROR', message: `WebSocket Error occurred for ${wsUrl}` });
            ws.close();
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.text) {
                    onTranscriptionRef.current(data.text, data.is_final);
                }
                if (data.volume !== undefined) {
                    setVolume(data.volume);
                }
                if (data.status === 'recording_started') setIsRecording(true);
                if (data.status === 'recording_stopped') setIsRecording(false);
            } catch {
                // Ignore non-JSON messages
            }
        };

        ws.onerror = () => {
            ws.close();
        };

        socketRef.current = ws;
    }, [backendPort]);

    useEffect(() => {
        connect();
        return () => {
            if (socketRef.current) {
                socketRef.current.onclose = null; // Prevent reconnect on intentional close
                socketRef.current.close();
            }
        };
    }, [connect]);

    const startRecording = useCallback((mode: string = 'dictation') => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({ command: 'start', mode }));
        }
    }, []);

    const stopRecording = useCallback(() => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({ command: 'stop' }));
        }
    }, []);

    const switchMode = useCallback((mode: string) => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({ command: 'switch_mode', mode }));
        }
    }, []);

    return { isRecording, isConnected, volume, startRecording, stopRecording, switchMode };
}
