import { useCallback, useEffect, useState } from 'react'
import { getApiError, notesApi } from '../api/api'
import { useAuth } from '../context/useAuth'

const emptyForm = { title: '', content: '' }

function NoteEditor({ note, onSave, onCancel, busy }) {
  const [form, setForm] = useState(
    note ? { title: note.title, content: note.content } : emptyForm,
  )

  const update = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  const submit = (event) => {
    event.preventDefault()
    onSave(form)
  }

  return (
    <form className="editor-card" onSubmit={submit}>
      <div className="editor-heading">
        <div>
          <p className="eyebrow">{note ? 'EDIT NOTE' : 'NEW NOTE'}</p>
          <h2>{note ? 'Make an update' : 'Write something down'}</h2>
        </div>
        <button type="button" className="text-button" onClick={onCancel}>
          Close
        </button>
      </div>
      <label>
        Title
        <input
          name="title"
          value={form.title}
          onChange={update}
          required
          minLength={1}
          maxLength={100}
          placeholder="Give your note a title"
        />
      </label>
      <label>
        Note
        <textarea
          name="content"
          value={form.content}
          onChange={update}
          required
          minLength={1}
          maxLength={10000}
          rows={6}
          placeholder="Start writing..."
        />
      </label>
      <div className="editor-actions">
        <span className="muted small">{form.content.length}/10,000 characters</span>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? 'Saving...' : note ? 'Save changes' : 'Save note'}
          </button>
        </div>
      </div>
    </form>
  )
}

function NoteCard({ note, onEdit, onDelete, deleting }) {
  const date = new Date(note.updatedAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <article className="note-card">
      <div className="note-card-top">
        <span className="note-label"><span className="note-dot" /> NOTE</span>
        <div className="note-actions">
          <button className="text-button" onClick={() => onEdit(note)}>
            Edit
          </button>
          <button
            className="text-button danger-text"
            onClick={() => onDelete(note)}
            disabled={deleting === note._id}
          >
            {deleting === note._id ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
      <h2>{note.title}</h2>
      <p className="note-content">{note.content}</p>
      <footer>Updated {date}</footer>
    </article>
  )
}

export default function NotesPage() {
  const { user, signOut } = useAuth()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState('')

  const loadNotes = useCallback(async () => {
    setError('')
    try {
      setNotes(await notesApi.list())
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not load your notes.'))
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial data loading is an external request; its result updates state asynchronously.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadNotes() }, [loadNotes])

  const saveNote = async (values) => {
    setSaving(true)
    setError('')
    try {
      if (editing) await notesApi.update(editing._id, values)
      else await notesApi.create(values)
      setEditorOpen(false)
      setEditing(null)
      await loadNotes()
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not save this note.'))
    } finally {
      setSaving(false)
    }
  }

  const deleteNote = async (note) => {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return
    setDeleting(note._id)
    setError('')
    try {
      await notesApi.remove(note._id)
      setNotes((current) => current.filter((item) => item._id !== note._id))
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not delete this note.'))
    } finally {
      setDeleting('')
    }
  }

  const startNewNote = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const startEdit = (note) => {
    setEditing(note)
    setEditorOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeEditor = () => {
    setEditorOpen(false)
    setEditing(null)
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <a className="brand" href="/notes"><span className="brand-mark">N</span> Noted</a>
        <div className="topbar-right">
          <span className="user-greeting">Hi, {user?.name?.split(' ')[0]}</span>
          <button className="button secondary sign-out" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <main className="notes-main">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR PERSONAL WORKSPACE</p>
            <h1>Your notes</h1>
            <p className="muted">A clear mind starts with getting it all down.</p>
          </div>
          <button className="button primary new-note" onClick={startNewNote}>
            <span aria-hidden="true">+</span> New note
          </button>
        </section>

        {error && (
          <div className="notice error" role="alert">
            <span>{error}</span>
            <div className="notice-actions">
              <button className="retry-button" onClick={loadNotes}>Retry</button>
              <button onClick={() => setError('')} aria-label="Dismiss error">Close</button>
            </div>
          </div>
        )}

        {editorOpen && (
          <NoteEditor
            key={editing?._id || 'new'}
            note={editing}
            onSave={saveNote}
            onCancel={closeEditor}
            busy={saving}
          />
        )}

        {loading ? (
          <div className="empty-state" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Gathering your notes...</p>
          </div>
        ) : notes.length ? (
          <section className="notes-grid" aria-label="Your notes">
            {notes.map((note) => (
              <NoteCard
                key={note._id}
                note={note}
                onEdit={startEdit}
                onDelete={deleteNote}
                deleting={deleting}
              />
            ))}
          </section>
        ) : !editorOpen && !error ? (
          <section className="empty-state">
            <div className="empty-icon" aria-hidden="true">N</div>
            <h2>No notes yet</h2>
            <p>Your ideas deserve a place. Create your first note to get started.</p>
            <button className="button primary" onClick={startNewNote}>Create your first note</button>
          </section>
        ) : null}

        {!loading && notes.length > 0 && (
          <p className="notes-count">
            {notes.length} {notes.length === 1 ? 'note' : 'notes'} in your workspace
          </p>
        )}
      </main>
      <footer className="app-footer">Made for your next big idea</footer>
    </div>
  )
}
