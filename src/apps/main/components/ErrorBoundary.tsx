import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
    children?: ReactNode;
    fallbackTitle?: string;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, errorInfo: null };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
        this.setState({ errorInfo });
    }

    public render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen w-full bg-black text-red-500 p-8 flex flex-col items-center justify-center overflow-auto font-mono">
                    <h1 className="text-xl font-bold mb-4 uppercase tracking-widest border-b border-red-500/50 pb-2">
                        CRITICAL RENDER FAILURE
                    </h1>
                    <div className="bg-red-950/20 border border-red-900/50 p-6 rounded-lg max-w-2xl w-full">
                        <h2 className="text-white font-bold mb-2">{this.state.error?.message}</h2>
                        <details className="mt-4 text-xs opacity-70 whitespace-pre-wrap">
                            <summary className="cursor-pointer hover:text-white mb-2">Stack Trace</summary>
                            {this.state.errorInfo?.componentStack}
                        </details>
                    </div>
                    <button
                        onClick={() => window.location.reload()}
                        className="mt-8 px-6 py-2 border border-red-500/50 rounded hover:bg-red-500/10 text-xs uppercase tracking-widest transition-colors"
                    >
                        Reload Window
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
