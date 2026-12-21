import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { ApiError } from '../../lib/api'
import { useTitle } from '../../lib/useTitle'
import { adminApi } from '../api'
import { useAdmin } from '../data'
import { Card, ErrorNote, PageHead } from '../ui'

const MIN = 4

/** The signed-in admin's own account: the name others see, and the password. */
export function AccountPage() {
  useTitle('Contul meu')
  const { me, refresh } = useAdmin()

  return (
    <>
      <PageHead title="Contul meu" sub={me?.email} />
      <div className="flex max-w-[560px] flex-col gap-6">
        <NameCard current={me?.displayName ?? ''} onSaved={refresh} />
        <PasswordCard email={me?.email ?? ''} />
      </div>
    </>
  )
}

function NameCard({ current, onSaved }: { current: string; onSaved: () => void }) {
  const [name, setName] = useState(current)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => setName(current), [current])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setNote(null)
    try {
      await adminApi.updateMe(name.trim())
      onSaved()
      setNote({ ok: true, text: 'Numele a fost salvat.' })
    } catch (err) {
      setNote({ ok: false, text: err instanceof ApiError && Object.values(err.fields)[0] ? Object.values(err.fields)[0] : 'Nu a reușit. Încearcă din nou.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={save} className="flex flex-col gap-4">
        <h2 className="t-h3 text-ink">Numele tău</h2>
        <TextField label="Nume" placeholder="ex. Daniel Pop" value={name} help="Apare în panou și în istoricul cererilor." onChange={(e) => setName(e.target.value)} />
        {note && (note.ok ? <p className="t-small text-success">{note.text}</p> : <ErrorNote>{note.text}</ErrorNote>)}
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || name.trim() === current}>
            {busy ? 'Se salvează…' : 'Salvează numele'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PasswordCard({ email }: { email: string }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (next.length < MIN) return setNote({ ok: false, text: `Parola nouă trebuie să aibă cel puțin ${MIN} caractere.` })
    if (next !== confirm) return setNote({ ok: false, text: 'Cele două parole noi nu sunt la fel.' })
    setBusy(true)
    setNote(null)
    try {
      await adminApi.changePassword(current, next)
      // A new password ends the old sign-in at its next refresh: sign in again with it now,
      // so the panel stays open.
      await adminApi.login(email, next)
      setCurrent('')
      setNext('')
      setConfirm('')
      setNote({ ok: true, text: 'Parola a fost schimbată.' })
    } catch (err) {
      const mismatch = err instanceof ApiError && Object.keys(err.fields).some((k) => /mismatch/i.test(k))
      setNote({ ok: false, text: mismatch ? 'Parola actuală nu este corectă.' : 'Parola nu a putut fi schimbată. Încearcă din nou.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={save} className="flex flex-col gap-4">
        <h2 className="t-h3 text-ink">Schimbă parola</h2>
        <TextField label="Parola actuală" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        <TextField
          label="Parolă nouă"
          type="password"
          autoComplete="new-password"
          required
          value={next}
          help={`Cel puțin ${MIN} caractere. Lungimea contează mai mult decât simbolurile.`}
          onChange={(e) => setNext(e.target.value)}
        />
        <TextField label="Confirmă parola nouă" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {note && (note.ok ? <p className="t-small text-success">{note.text}</p> : <ErrorNote>{note.text}</ErrorNote>)}
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !current || !next || !confirm}>
            {busy ? 'Se salvează…' : 'Schimbă parola'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
