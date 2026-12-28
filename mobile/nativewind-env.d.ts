import type * as React from 'react';
import 'react-native';

declare global {
  namespace JSX {
    type Element = React.JSX.Element;
  }
}

declare module 'react-native' {
  interface ViewProps {
    className?: string;
  }
  interface TextProps {
    className?: string;
  }
  interface TextInputProps {
    className?: string;
  }
  interface ImagePropsBase {
    className?: string;
  }
  interface PressableProps {
    className?: string;
  }
  interface ScrollViewProps {
    className?: string;
    contentContainerClassName?: string;
  }
  interface KeyboardAvoidingViewProps {
    className?: string;
  }
}

export {};
