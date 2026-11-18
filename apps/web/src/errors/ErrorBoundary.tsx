import type { ReactNode } from 'react';
import { Component } from 'react';
import { ErrorPage } from '../pages/ErrorPage';
import { reportError } from './report';

interface Props {
  children: ReactNode;
  /** The boundary clears itself when this changes (e.g. the visitor navigates to another page). */
  resetKey: string;
}
interface State {
  failed: boolean;
}

/** Catches errors thrown while rendering a page and shows the friendly error page instead of a blank screen. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error): void {
    void reportError(error, this.props.resetKey);
  }

  override componentDidUpdate(previous: Props): void {
    if (previous.resetKey !== this.props.resetKey && this.state.failed)
      this.setState({ failed: false });
  }

  private readonly retry = (): void => {
    this.setState({ failed: false });
  };

  override render(): ReactNode {
    return this.state.failed ? <ErrorPage onRetry={this.retry} /> : this.props.children;
  }
}
