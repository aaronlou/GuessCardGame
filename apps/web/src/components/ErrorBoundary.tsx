import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("词不达意 crashed", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="crash-screen">
        <div className="crash-card">
          <span className="brand__seal" aria-hidden>词</span>
          <p className="eyebrow">A LITTLE BREAK</p>
          <h1>这个词，卡在嘴边了。</h1>
          <p>页面遇到了点小状况。刷新一下，我们重新开一局。</p>
          <button type="button" className="btn btn--primary btn--lg" onClick={() => window.location.reload()}>
            刷新重来
          </button>
        </div>
      </div>
    );
  }
}
