import React, { Component, Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function GlbInstance({ url, scale = 1 }: { url: string; scale?: number }) {
  const gltf = useGLTF(url, true);
  const cloned = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return <primitive object={cloned} scale={scale} />;
}

interface ChubbyModelProps {
  glbUrl: string | null;
  scale?: number;
  fallback: React.ReactNode;
}

export function ChubbyModel({ glbUrl, scale = 1, fallback }: ChubbyModelProps) {
  if (!glbUrl) {
    return <>{fallback}</>;
  }
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbInstance url={glbUrl} scale={scale} />
      </Suspense>
    </ModelErrorBoundary>
  );
}
