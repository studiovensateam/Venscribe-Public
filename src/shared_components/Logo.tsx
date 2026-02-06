import React from 'react';
import logoUrl from '../assets/logos/logo.png';

interface LogoProps {
    className?: string;
    size?: number | string;
    isDarkMode?: boolean;
}

const Logo: React.FC<LogoProps> = ({
    className = "",
    size = 40,
    isDarkMode = false
}) => {
    return (
        <img
            src={logoUrl}
            alt="Venscribe Logo"
            className={`select-none ${className}`}
            style={{
                width: size,
                height: 'auto',
                filter: isDarkMode ? 'invert(1) brightness(2)' : 'none'
            }}
            draggable={false}
        />
    );
};

export default Logo;
