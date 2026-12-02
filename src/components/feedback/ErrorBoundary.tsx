import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorState } from '@/components/ui/ErrorState'
import { logger } from '@/lib/logger'

type Props = {
  children: ReactNode
  /** При изменении значения граница сбрасывается (например, при смене маршрута) */
  resetKey?: unknown
  fallback?: (reset: () => void) => ReactNode
}

type State = { error: Error | null; resetKey: unknown }

/**
 * Перехватывает ошибки рендера в своём поддереве, чтобы сбой одного блока
 * не ломал всё приложение. Ошибка пишется в журнал (lib/logger).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey }
    return null
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error('Ошибка рендера', { error, componentStack: info.componentStack })
  }

  reset = () => this.setState({ error: null })

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.fallback) return this.props.fallback(this.reset)
    return (
      <ErrorState
        title="Этот раздел временно не работает"
        description="Мы уже записали ошибку. Попробуйте обновить блок или перезагрузить страницу."
        onRetry={this.reset}
        className="my-6"
      />
    )
  }
}
