/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./popup.html",
        "./src/**/*.{js,jsx,ts,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                salesforce: {
                    blue: '#0176d3',
                    darkBlue: '#014486',
                    lightBlue: '#1b96ff',
                    navy: '#001639',
                    cloud: '#00a1e0',
                    success: '#2e844a',
                    warning: '#fe9339',
                    error: '#ea001e',
                    gray: {
                        50: '#f3f3f3',
                        100: '#e5e5e5',
                        200: '#c9c9c9',
                        300: '#aeaeae',
                        400: '#939393',
                        500: '#706e6b',
                        600: '#514f4d',
                        700: '#3e3e3c',
                        800: '#2b2826',
                        900: '#181818',
                    }
                }
            },
            fontFamily: {
                salesforce: ['Salesforce Sans', 'Arial', 'sans-serif'],
            },
            animation: {
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'slide-in': 'slideIn 0.3s ease-out',
                'fade-in': 'fadeIn 0.2s ease-out',
            },
            keyframes: {
                slideIn: {
                    '0%': { transform: 'translateX(100%)', opacity: '0' },
                    '100%': { transform: 'translateX(0)', opacity: '1' },
                },
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
            },
        },
    },
    plugins: [],
}
