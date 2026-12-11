export const Loading = () => <p className="muted" role="status">Loading…</p>

export function ErrorMessage({ message, onRetry, retryLabel = 'Retry' }) {
  if (!message) return null
  return (
    <div className="error" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" className="small" onClick={onRetry}>{retryLabel}</button>}
    </div>
  )
}

export const Success = ({ message }) => (message ? <p className="success" role="status">{message}</p> : null)

export const RoleBadge = ({ role }) => <span className={`badge role-${role}`}>{role}</span>

export const Badge = ({ tone = 'neutral', children }) => <span className={`badge ${tone}`}>{children}</span>

export const Empty = ({ children }) => <p className="empty">{children}</p>

export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** Turns an ISO datetime into the value a datetime-local input expects. */
export const toLocalInput = (value) => (value ? String(value).slice(0, 16) : '')
