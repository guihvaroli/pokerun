import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isola falhas de renderização ou de chunks dinâmicos para nunca derrubar
 * o emulador em execução nem deixar a tela preta.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar este painel.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[PokeRun ErrorBoundary]', error, info);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="mx-auto my-8 max-w-lg rounded-xl border p-5 text-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--danger-border)',
        }}
      >
        <AlertTriangle
          className="mx-auto h-7 w-7"
          style={{ color: 'var(--danger-text)' }}
        />
        <h3
          className="mt-2 text-sm font-bold"
          style={{ color: 'var(--text-primary)' }}
        >
          {this.props.fallbackTitle ?? 'Algo deu errado neste painel'}
        </h3>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          Seu emulador continua rodando sem perder progresso. Se acabou de sair uma atualização do site, tente recuperar o painel abaixo.
        </p>
        {this.state.errorMessage && (
          <p
            className="mt-2 truncate rounded px-2 py-1 font-mono text-[10px]"
            style={{
              backgroundColor: 'var(--bg-app)',
              color: 'var(--text-muted)',
            }}
          >
            {this.state.errorMessage}
          </p>
        )}
        <button
          type="button"
          onClick={this.handleRecover}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-on)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Recuperar painel
        </button>
      </div>
    );
  }
}
