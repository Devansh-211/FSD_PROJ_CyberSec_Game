// src/components/layout/ErrorBoundary.tsx
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in GRIDSHIELD // OS:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#09090B] flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="max-w-md w-full bg-[#121215] border border-[#F43F5E]/50 rounded-md p-6">
            <div className="w-10 h-10 rounded-sm bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-[#F43F5E] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={20} />
            </div>
            <h2 className="font-mono text-sm font-bold text-[#F43F5E] uppercase tracking-wider mb-2">
              KERNEL PANIC // SYSTEM FAULT
            </h2>
            <p className="text-xs text-[#A1A1AA] font-mono mb-4 leading-relaxed">
              An unexpected exception was encountered in the execution pipeline. The runtime has halted to protect persistent state.
            </p>
            {this.state.error && (
              <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 text-left font-mono text-xs text-[#F43F5E] mb-6 overflow-x-auto">
                {this.state.error.message || 'Unknown runtime error'}
              </div>
            )}
            <Button
              variant="danger"
              icon={<RefreshCw size={14} />}
              onClick={this.handleReload}
              className="w-full"
            >
              RESTART GRIDSHIELD RUNTIME
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
