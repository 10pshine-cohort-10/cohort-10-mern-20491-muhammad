import { useCallback, useEffect, useState } from 'react'
import DOMPurify from 'dompurify'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { getApiError, notesApi } from '../api/api'
import { useAuth } from '../context/useAuth'
import { countCharacters, hasVisibleText, richContentToVisibleText, toPlainTextEditorHtml } from '../utils/noteContent'

const emptyForm = { title: '', content: '' }
const MAX_CONTENT_LENGTH = 10000
const RICH_CONTENT_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h1', 'h2', 'h3',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
]

/** @param {string} content @returns {string} */
const sanitizeRichContent = (content) => DOMPurify.sanitize(content, {
  ALLOWED_TAGS: RICH_CONTENT_TAGS,
  ALLOWED_ATTR: [],
})

/** @param {string} content @param {'plain' | 'rich'} [contentFormat] @returns {string} */
const toEditorContent = (content, contentFormat = 'plain') => {
  if (contentFormat === 'rich') return sanitizeRichContent(content)
  return toPlainTextEditorHtml(content)
}

/** @param {string} content @param {'plain' | 'rich'} [contentFormat] @returns {string} */
const getContentText = (content, contentFormat = 'plain') => {
  if (contentFormat !== 'rich') return content
  return richContentToVisibleText(toEditorContent(content, contentFormat))
}

/** @param {string} content @param {'plain' | 'rich'} [contentFormat] @returns {number} */
const getContentLength = (content, contentFormat = 'plain') => {
  const text = getContentText(content, contentFormat)
  return hasVisibleText(text) ? countCharacters(text) : 0
}

/** @param {string} content @param {'plain' | 'rich'} [contentFormat] @returns {boolean} */
const isContentEmpty = (content, contentFormat = 'plain') => !hasVisibleText(getContentText(content, contentFormat))

/** @typedef {{_id: string, title: string, content: string, contentFormat?: 'plain' | 'rich', updatedAt: string}} Note */
/** @typedef {{note: Note | null, onSave: (payload: {title: string, content: string, contentFormat: 'rich'}) => void, onCancel: () => void, busy: boolean}} NoteEditorProps */
/** @param {NoteEditorProps} props */
function NoteEditor({ note, onSave, onCancel, busy }) {
  const [form, setForm] = useState(
    note ? { title: note.title, content: toEditorContent(note.content, note.contentFormat) } : emptyForm,
  )
  const initialContent = note ? toEditorContent(note.content, note.contentFormat) : ''
  const [contentLength, setContentLength] = useState(getContentLength(initialContent, 'rich'))
  const editor = useEditor({
    extensions: [StarterKit.configure({ strike: false, link: false, horizontalRule: false })],
    content: initialContent,
    parseOptions: { preserveWhitespace: 'full' },
    editorProps: {
      attributes: {
        'aria-label': 'Note content',
        class: 'rich-text-area',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      setForm((current) => ({ ...current, content: currentEditor.getHTML() }))
      setContentLength(getContentLength(currentEditor.getHTML(), 'rich'))
    },
  })

  const editorState = useEditorState({ editor, selector: ({ editor: currentEditor }) => ({
    bold: currentEditor?.isActive('bold') || false,
    italic: currentEditor?.isActive('italic') || false,
    underline: currentEditor?.isActive('underline') || false,
    heading1: currentEditor?.isActive('heading', { level: 1 }) || false,
    heading2: currentEditor?.isActive('heading', { level: 2 }) || false,
    bulletList: currentEditor?.isActive('bulletList') || false,
    orderedList: currentEditor?.isActive('orderedList') || false,
    canUndo: currentEditor?.can().undo() || false,
    canRedo: currentEditor?.can().redo() || false,
  }) })

  /** @param {import('react').ChangeEvent<HTMLInputElement>} event */
  const updateTitle = (event) => {
    setForm((current) => ({ ...current, title: event.target.value }))
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  const submit = (event) => {
    event.preventDefault()
    if (!editor) return
    const content = editor.getHTML()
    const latestLength = getContentLength(content, 'rich')
    setContentLength(latestLength)
    if (isContentEmpty(content, 'rich') || latestLength > MAX_CONTENT_LENGTH) return
    onSave({ ...form, content, contentFormat: 'rich' })
  }

  /** @param {(instance: import('@tiptap/core').Editor) => void} command */
  const runCommand = (command) => {
    if (!editor) return
    command(editor)
    editor.commands.focus()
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
          onChange={updateTitle}
          required
          minLength={1}
          maxLength={100}
          placeholder="Give your note a title"
        />
      </label>
      <div className="rich-editor-field">
        <span className="field-label" id="note-content-label">Note</span>
        <div className="rich-editor" aria-labelledby="note-content-label">
          <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
            <button type="button" aria-label="Bold" title="Bold" aria-pressed={editorState?.bold || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleBold().run())}><strong>B</strong></button>
            <button type="button" aria-label="Italic" title="Italic" aria-pressed={editorState?.italic || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleItalic().run())}><em>I</em></button>
            <button type="button" aria-label="Underline" title="Underline" aria-pressed={editorState?.underline || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleUnderline().run())}><u>U</u></button>
            <span className="toolbar-divider" aria-hidden="true" />
            <button type="button" aria-label="Heading 1" title="Heading 1" aria-pressed={editorState?.heading1 || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleHeading({ level: 1 }).run())}>H1</button>
            <button type="button" aria-label="Heading 2" title="Heading 2" aria-pressed={editorState?.heading2 || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleHeading({ level: 2 }).run())}>H2</button>
            <span className="toolbar-divider" aria-hidden="true" />
            <button type="button" aria-label="Bulleted list" title="Bulleted list" aria-pressed={editorState?.bulletList || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleBulletList().run())}>• List</button>
            <button type="button" aria-label="Numbered list" title="Numbered list" aria-pressed={editorState?.orderedList || false} disabled={!editor} onClick={() => runCommand((instance) => instance.chain().toggleOrderedList().run())}>1. List</button>
            <span className="toolbar-divider" aria-hidden="true" />
            <button type="button" aria-label="Undo" title="Undo" disabled={!editorState?.canUndo} onClick={() => runCommand((instance) => instance.chain().undo().run())}>↶</button>
            <button type="button" aria-label="Redo" title="Redo" disabled={!editorState?.canRedo} onClick={() => runCommand((instance) => instance.chain().redo().run())}>↷</button>
          </div>
          <EditorContent editor={editor} />
        </div>
      </div>
      <div className="editor-actions">
        <span className={`muted small ${contentLength > MAX_CONTENT_LENGTH ? 'character-limit-error' : ''}`} aria-live="polite">{contentLength.toLocaleString()}/10,000 characters</span>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="button primary" disabled={busy || !editor || isContentEmpty(editor.getHTML(), 'rich') || contentLength > MAX_CONTENT_LENGTH}>
            {busy ? 'Saving...' : note ? 'Save changes' : 'Save note'}
          </button>
        </div>
      </div>
    </form>
  )
}

/** @typedef {{note: Note, onEdit: (note: Note) => void, onDelete: (note: Note) => void, deleting: string}} NoteCardProps */
/** @param {NoteCardProps} props */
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
      {note.contentFormat === 'rich' ? (
        <div className="note-content rich-note-content" dangerouslySetInnerHTML={{ __html: sanitizeRichContent(note.content) }} />
      ) : (
        <p className="note-content">{note.content}</p>
      )}
      <footer>Updated {date}</footer>
    </article>
  )
}

export default function NotesPage() {
  const { user, signOut } = useAuth()
  const [notes, setNotes] = useState(/** @type {Note[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(/** @type {Note | null} */ (null))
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

  /** @param {{title: string, content: string, contentFormat: 'rich'}} values */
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

  /** @param {Note} note */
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

  /** @param {Note} note */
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
