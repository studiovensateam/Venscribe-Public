import { useState, useEffect, useRef } from 'react';

export function useMicLevel(deviceId: number | string | null | undefined) {
    const [level, setLevel] = useState(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    useEffect(() => {
        let animationFrame: number;
        let mounted = true;

        const startMonitoring = async () => {
            if (deviceId === null || deviceId === undefined) return;

            try {
                // Determine constraint based on deviceId type from useSystem/PyAudio vs Web
                // Note: The backend returns INT IDs. The Browser needs STRING IDs.
                // This is a known mismatch. For now, we try to use it if it's a string, or just default audio if unavailable.
                // If deviceId is a number (PyAudio), we can't easily map it to browser ID without enumeration matching.
                // Assuming for now the user selected a device that might be mappable or just using default.
                // Ideally, useSystem should return Browser Device IDs.

                const constraints: MediaStreamConstraints = {
                    audio: deviceId ? { deviceId: { exact: deviceId as string } } : true
                };

                const stream = await navigator.mediaDevices.getUserMedia(constraints);
                if (!mounted) {
                    stream.getTracks().forEach(t => t.stop());
                    return;
                }

                streamRef.current = stream;
                const audioContext = new window.AudioContext();
                audioContextRef.current = audioContext;
                const source = audioContext.createMediaStreamSource(stream);
                const analyser = audioContext.createAnalyser();
                analyser.fftSize = 256;
                source.connect(analyser);

                const dataArray = new Uint8Array(analyser.frequencyBinCount);

                const update = () => {
                    if (!mounted) return;
                    analyser.getByteFrequencyData(dataArray);

                    // Root Mean Square
                    let sum = 0;
                    for (let i = 0; i < dataArray.length; i++) {
                        sum += dataArray[i] * dataArray[i];
                    }
                    const rms = Math.sqrt(sum / dataArray.length);
                    // dataArray is 0-255. RMS will be 0-255.
                    // Normalize to 0-100?
                    // Just pass raw 0-100 approx
                    setLevel(Math.min(100, (rms / 128) * 100));

                    animationFrame = requestAnimationFrame(update);
                };
                update();
            } catch (e) {
                console.error("Mic monitoring failed", e);
            }
        };

        startMonitoring();

        return () => {
            mounted = false;
            if (animationFrame) cancelAnimationFrame(animationFrame);
            if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
            if (audioContextRef.current) audioContextRef.current.close();
        };
    }, [deviceId]);

    return level;
}
