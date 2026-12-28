import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton } from './PrimaryButton';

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

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error UI fallback handles recovery cleanly without exposing internals
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View className="flex-1 items-center justify-center bg-surface-muted px-6">
          <Text className="text-lg font-bold text-ink">Something went wrong</Text>
          <Text className="mt-2 text-center text-sm text-ink-secondary">
            An unexpected screen error occurred. Tap below to reload the view.
          </Text>
          <View className="mt-5 w-full max-w-xs">
            <PrimaryButton label="Reload" onPress={this.handleReset} />
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}
