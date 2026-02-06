export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                verba: {
                    base: '#201c1d',
                    purple: '#7d67c1',
                    green: '#cde7aa',
                    orange: '#ebb76e',
                    terra: '#cb755b',
                    white: '#ffffff',
                    // Retaining some legacy tokens for compatibility if needed, but primary palette is above
                    surface: '#1c1c1e',
                    primary: '#0a84ff',
                    success: '#30d158',
                    destructive: '#ff453a',
                    subtext: '#8e8e93',
                }
            },
            animation: {
                blob: "blob 10s infinite",
                'fade-in-up': 'fadeInUp 0.5s ease-out',
                'fade-in-down': 'fadeInDown 0.5s ease-out',
            },
            keyframes: {
                blob: {
                    "0%": { transform: "translate(0px, 0px) scale(1)" },
                    "33%": { transform: "translate(30px, -50px) scale(1.1)" },
                    "66%": { transform: "translate(-20px, 20px) scale(0.9)" },
                    "100%": { transform: "translate(0px, 0px) scale(1)" },
                },
                fadeInUp: {
                    '0%': { opacity: '0', transform: 'translateY(10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                fadeInDown: {
                    '0%': { opacity: '0', transform: 'translateY(-10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                }
            },
        }
    },
    plugins: [],
}
