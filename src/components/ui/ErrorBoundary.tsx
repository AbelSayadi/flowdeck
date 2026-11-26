import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected UI error occurred.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Kept local-only; no external telemetry
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <Card className="mx-auto mt-12 max-w-lg">
        <CardContent className="space-y-4 py-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/30 bg-red-500/10 text-red-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Something went wrong in this view
            </h2>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              {this.state.message}
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Recover View
          </Button>
        </CardContent>
      </Card>
    );
  }
}
