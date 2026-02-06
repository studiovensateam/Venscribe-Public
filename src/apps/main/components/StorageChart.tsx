
import React, { useEffect, useState } from 'react';
import { Logger } from '../../../core/utils/Logger';
import GlassCard from '../../../shared_components/GlassCard';
import { apiFetch } from '../../../core/api';

interface ModelUsage {
    id: string;
    name: string;
    size_bytes: number;
    size_str: string;
}

interface StorageData {
    total_bytes: number;
    total_str: string;
    models: ModelUsage[];
}

interface StorageChartProps {
    isDarkMode: boolean;
}

const StorageChart: React.FC<StorageChartProps> = ({ isDarkMode }) => {
    const [data, setData] = useState<StorageData | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchStorage = async () => {
        try {
            const response = await apiFetch("/models/storage");
            if (response.ok) {
                const json = await response.json();
                setData(json);
            } else {
                Logger.error("StorageChart", `Fetch failed: ${response.status} ${response.statusText}`);
            }
        } catch (e) {
            Logger.error("StorageChart", "Failed to fetch storage stats", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStorage();
        const interval = setInterval(fetchStorage, 10000);
        return () => clearInterval(interval);
    }, []);

    // Skeleton Loading
    if (loading) {
        return (
            <GlassCard className="h-64 flex items-center justify-center animate-pulse" hoverEffect={false}>
                <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-white/20 animate-spin"></div>
            </GlassCard>
        );
    }

    if (!data) return null;

    // SVG Config
    const totalBytes = data.total_bytes;
    const formattedTotal = data.total_str;
    const size = 160;
    const strokeWidth = 12;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const center = size / 2;

    // Premium Color Palette (Vibrant Gradients reference)
    const colors = ['#FF4B1F', '#FF9068', '#3b82f6', '#10b981', '#a855f7', '#facc15', '#ec4899'];

    let currentAngle = 0;

    return (
        <GlassCard className="p-8 animate-fade-in-up" hoverEffect={false}>
            <header className="mb-8">
                <h3 className="text-2xl font-light tracking-tight text-gray-900 dark:text-white mb-2">
                    Storage Usage
                </h3>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500 dark:text-white/40">
                    Local Models & App Data
                </p>
            </header>

            <div className="flex flex-col md:flex-row items-center gap-12">
                {/* Donut Chart */}
                <div className="relative shrink-0" style={{ width: size, height: size }}>
                    <svg width={size} height={size} className="transform -rotate-90">
                        {/* Background Circle */}
                        <circle
                            cx={center}
                            cy={center}
                            r={radius}
                            fill="transparent"
                            stroke={isDarkMode ? "#27272a" : "#f4f4f5"}
                            strokeWidth={strokeWidth}
                            className="transition-colors duration-500"
                        />
                        {/* Segments */}
                        {data.models.map((item, i) => {
                            const percentage = item.size_bytes / totalBytes;
                            const dashArray = percentage * circumference;
                            const emptyDash = circumference - dashArray;

                            const segmentElement = (
                                <circle
                                    key={item.id}
                                    cx={center}
                                    cy={center}
                                    r={radius}
                                    fill="transparent"
                                    stroke={colors[i % colors.length]}
                                    strokeWidth={strokeWidth}
                                    strokeDasharray={`${dashArray} ${emptyDash}`}
                                    strokeDashoffset={-currentAngle}
                                    strokeLinecap="round"
                                    className="transition-all duration-1000 ease-out"
                                />
                            );
                            currentAngle += dashArray;
                            return segmentElement;
                        })}
                    </svg>

                    {/* Center Text */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-3xl font-light tracking-tighter text-gray-900 dark:text-white">
                            {formattedTotal.split(' ')[0]}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-white/50">
                            {formattedTotal.split(' ')[1]}
                        </span>
                    </div>
                </div>

                {/* Legend / List */}
                <div className="flex-1 w-full space-y-4">
                    {data.models.map((item, i) => (
                        <div key={item.id} className="flex items-center justify-between group p-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-default">
                            <div className="flex items-center gap-4">
                                <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: colors[i % colors.length] }}></div>
                                <div className="flex flex-col">
                                    <span className="text-sm font-medium text-gray-800 dark:text-gray-200 group-hover:text-black dark:group-hover:text-white transition-colors">
                                        {item.name}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                                {/* Bar Visual */}
                                <div className="hidden sm:block h-1.5 w-24 rounded-full overflow-hidden bg-black/5 dark:bg-white/10">
                                    <div
                                        className="h-full rounded-full transition-all duration-1000 ease-out"
                                        style={{
                                            width: `${(item.size_bytes / totalBytes) * 100}%`,
                                            backgroundColor: colors[i % colors.length]
                                        }}
                                    />
                                </div>
                                <span className="text-xs font-mono text-gray-500 dark:text-gray-400 w-16 text-right group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                                    {item.size_str}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </GlassCard>
    );
};

export default StorageChart;
