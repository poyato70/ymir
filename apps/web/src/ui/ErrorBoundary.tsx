import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    errorMessage: null
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      errorMessage: error instanceof Error ? error.message : "Unexpected rendering error"
    };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("Ymir frontend error", { error, errorInfo });
  }

  public override render(): ReactNode {
    if (this.state.errorMessage !== null) {
      return (
        <main className="error-boundary" role="alert">
          <p className="eyebrow">Ymir</p>
          <h1>Scene render failed</h1>
          <p>{this.state.errorMessage}</p>
        </main>
      );
    }

    return this.props.children;
  }
}
