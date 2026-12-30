import React from 'react';
import { RotateCcw } from 'lucide-react';
import { MASCOT_ASSETS } from '../data/seedData';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "S'ha produït un error inesperat.",
    };
  }

  componentDidCatch(error: Error) {
    console.error('PiuApunts ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--piu-canvas)] text-[var(--piu-text)]">
          <div className="max-w-md w-full rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-8 text-center">
            <img
              src={MASCOT_ASSETS.static}
              alt="Mascota de PiuApunts"
              className="w-24 h-24 mx-auto object-contain mb-4"
            />
            <h1 className="text-xl font-bold mb-2">Ups! Alguna cosa no ha anat bé</h1>
            <p className="text-sm text-[var(--piu-text-muted)] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-semibold text-sm px-5 py-2.5 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarrega PiuApunts
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
