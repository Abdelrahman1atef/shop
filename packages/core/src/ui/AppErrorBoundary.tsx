import { Component, type ErrorInfo, type ReactNode } from "react";
import { StatePanel } from "./StatePanel";

type Props = {
  /** The app this boundary belongs to, so the log says where it fired. */
  app: string;
  title: string;
  detail?: string;
  actionLabel: string;
  /** Change it to clear a caught error, such as the current route key. */
  resetKey?: string;
  onReload?: () => void;
  children: ReactNode;
};

type State = { failed: boolean };

/**
 * The last line of defence: an unhandled render error shows the error panel
 * with a reload action instead of a white page. Mounted once per app, outside
 * the providers, so a failing provider is caught too.
 *
 * It is deliberately not the only net. Route errors are handled inside the
 * router by each app's errorElement, which keeps the shell and the history;
 * this one covers everything the router cannot, such as a provider or a root
 * render. `resetKey` clears the caught error when the app moves on.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const route = window.location.hash || window.location.pathname || "/";
    console.error(
      `[${this.props.app}] unhandled UI error at ${route}`,
      error,
      info.componentStack,
    );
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
