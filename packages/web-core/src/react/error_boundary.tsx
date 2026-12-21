import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** What the reader sees instead of a blank page. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
  /** Change it to clear a caught error, such as the current route key. */
  resetKey?: string;
};

type State = { error?: Error };

/**
 * The last line of defence. A render error shows a fallback with a working way
 * out instead of a white screen, and the error is reported through the hook the
 * app already owns rather than a console call that ships to every reader.
 *
 * It is not the only net: a route error boundary keeps the shell and the
 * history, while this one catches what the router cannot, such as a provider.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: undefined });
  }

  reset = () => this.setState({ error: undefined });

  render() {
    if (!this.state.error) return this.props.children;
    return this.props.fallback(this.state.error, this.reset);
  }
}
