export const Loading = () => <p className="muted" role="status">Loading…</p>

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="error" role="alert">
      {message}
      {onRetry && <button type="button" onClick={onRetry}>Retry</button>}
    </div>
  )
}
