import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Peshawar DayMate ErrorBoundary]', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF6F0] text-[#1E1A16] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFDF9] border border-[#DED5C7] p-6 sm:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#9E4A32]">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>Unexpected interface error</span>
            </div>
            <h1 className="font-display text-2xl font-medium text-[#1E1A16]">
              Peshawar DayMate hit a snag
            </h1>
            <p className="text-sm text-[#5A5147] leading-relaxed">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium text-[#1E1A16] bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
