import { Component, type ErrorInfo, type ReactNode } from "react";
import { StatePanel } from "./StatePanel";

type Props = {
  title: string;
  detail?: string;
  actionLabel: string;
  onReload?: () => void;
  children: ReactNode;
};

type State = { failed: boolean };

/**
 * The last line of defence: an unhandled render error shows the error panel
 * with a reload action instead of a white page. Mounted once per app, outside
 * the providers, so a failing provider is caught too.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page">
        <StatePanel
          tone="error"
          title={this.props.title}
          detail={this.props.detail}
          action={{
            label: this.props.actionLabel,
            onClick: this.props.onReload ?? (() => window.location.reload()),
          }}
        />
      </div>
    );
  }
}
