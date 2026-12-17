import { Component, type ErrorInfo, type ReactNode } from 'react';
import { LOAD_ERROR_EVENT } from '@/lib/lazyWithReload';

/** Remains outside providers so login/provider errors cannot blank the entire app. */
export class AppErrorBoundary extends Component<{ children: ReactNode; listenToPreload?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[AppErrorBoundary]', error, info.componentStack); }
  onLoadError = () => this.setState({ failed: true });
  componentDidMount() {
    if (this.props.listenToPreload) window.addEventListener(LOAD_ERROR_EVENT, this.onLoadError);
  }
  componentWillUnmount() {
    window.removeEventListener(LOAD_ERROR_EVENT, this.onLoadError);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" className="min-h-48 flex flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <h1 className="text-xl font-semibold">Não foi possível carregar esta tela</h1>
        <p className="max-w-md text-sm text-muted-foreground">A plataforma pode ter sido atualizada ou sua conexão pode ter sido interrompida. Verifique a conexão e tente novamente.</p>
        <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={() => window.location.reload()}>Tentar novamente</button>
        <p className="text-xs text-muted-foreground">Se continuar acontecendo, avise a equipe com o horário e uma imagem desta tela.</p>
      </section>
    );
  }
}
