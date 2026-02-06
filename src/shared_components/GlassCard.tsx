
import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
    className?: string;
    hoverEffect?: boolean;
}

const GlassCard: React.FC<GlassCardProps> = ({
    children,
    className = "",
    hoverEffect = true,
    ...props
}) => {
    return (
        <div
            className={`glass bg-white/60 dark:bg-white/[0.02] border-black/5 dark:border-white/[0.08] backdrop-blur-2xl rounded-[2rem] p-8 flex flex-col transition-all duration-500 ${hoverEffect ? 'hover:bg-white/80 dark:hover:bg-white/[0.04] hover:border-black/10 dark:hover:border-white/20 hover:shadow-2xl ease-out' : ''} ${className}`}
            {...props}
        >
            {children}
        </div>
    );
};

export default GlassCard;
