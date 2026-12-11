// Admins: user accounts with search / role filter / sorting / paging; change roles, delete accounts.
import { useState } from 'react'
import { useAuth } from '../auth'
import { Empty, ErrorMessage, Loading, RoleBadge } from '../components/ui'
import { FilterSelect, ListControls, Pagination } from '../components/ListControls'
import { useFetch } from '../hooks/useFetch'
import { pick, useUrlParams } from '../hooks/useUrlParams'
import { deleteUser, listUsers, setUserRole } from '../services/usersService'

const ROLES = ['guest', 'organizer', 'admin']
const DEFAULTS = { search: '', role: '', sort: 'id', order: 'asc', page: '1', limit: '10' }
const SORTS = [['id', 'Joined'], ['username', 'Username'], ['role', 'Role']]

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [params, update, reset] = useUrlParams(DEFAULTS)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const { data, error, reload } = useFetch(() => listUsers(pick(params, Object.keys(DEFAULTS))), [params])

  const run = async (id, action) => {
    setActionError('')
    setBusyId(id)
    try {
      await action()
      await reload()
    } catch (e) {
      setActionError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <h1>Users</h1>
      <p className="muted">
        New accounts are <strong>guests</strong>. Make wedding organizers <strong>organizer</strong>;
        <strong> admins</strong> can also manage accounts.
      </p>
      <ListControls params={params} update={update} reset={reset} sortOptions={SORTS} searchPlaceholder="Username…">
        <FilterSelect label="Role" name="role" params={params} update={update} options={ROLES.map((r) => [r, r])} />
      </ListControls>
      <ErrorMessage message={error} onRetry={reset} retryLabel="Reset filters" />
      <ErrorMessage message={actionError} />
      {!data ? (!error && <Loading />) : data.items.length === 0 ? <Empty>No users match these filters.</Empty> : (
        <>
          <div className="scroll">
            <table>
              <thead><tr><th>User</th><th>Role</th><th>Joined</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {data.items.map((u) => {
                  const self = u.id === me.id
                  return (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong> {self && <span className="muted">(you)</span>}</td>
                      <td>
                        {self ? <RoleBadge role={u.role} /> : (
                          <select aria-label={`Role of ${u.username}`} value={u.role} disabled={busyId === u.id}
                            onChange={(e) => run(u.id, () => setUserRole(u.id, e.target.value))}>
                            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                          </select>
                        )}
                      </td>
                      <td>{new Date(u.created_at).toLocaleDateString()}</td>
                      <td>
                        {!self && (
                          <button type="button" className="small danger" disabled={busyId === u.id}
                            onClick={() => window.confirm(`Delete the account ${u.username} and its RSVP?`)
                              && run(u.id, () => deleteUser(u.id))}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={(page) => update({ page })} />
        </>
      )}
    </>
  )
}
