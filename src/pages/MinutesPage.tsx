import { Link, useParams } from 'react-router'
import { MinutesEditor } from '../components/minutes/MinutesEditor'
import { ConfirmButton } from '../components/ui/ConfirmButton'
import { FormMessage } from '../components/ui/FormMessage'
import { LoadingScreen } from '../components/ui/LoadingScreen'
import { formatDateTime } from '../domain/dates'
import { formatEventPeriod } from '../domain/eventFormat'
import { draftFromMinutes } from '../domain/minutes'
import { useAuth } from '../hooks/useAuth'
import { useMinutes } from '../hooks/useMinutes'
import { useTeamMembers } from '../hooks/useTeamMembers'
import styles from './MinutesPage.module.css'

// Ata de um evento (RF-37). Quem vê o evento lê e edita (RN-12).
export function MinutesPage() {
  const { eventId = '' } = useParams()
  const { user } = useAuth()
  const { members } = useTeamMembers()
  const { event, minutes, loading, error, save, remove } = useMinutes(eventId)

  if (loading && !event) return <LoadingScreen />

  if (!event) {
    return (
      <div className={styles.page}>
        <Link to="/atas" className={styles.back}>
          ← Atas
        </Link>
        <FormMessage tone="error">{error ?? 'Evento não encontrado, ou você não tem acesso a ele.'}</FormMessage>
      </div>
    )
  }

  const editorName = (id: string | null) =>
    id === user?.id ? 'você' : (members.find((m) => m.userId === id)?.name ?? 'ex-membro')

  return (
    <div className={styles.page}>
      <Link to="/atas" className={styles.back}>
        ← Atas
      </Link>
      <header className={styles.header}>
        <p className={styles.kicker}>Ata da reunião</p>
        <h1 className={styles.title}>{event.title}</h1>
        <p className={styles.period}>{formatEventPeriod(event)}</p>
        {minutes && (
          <p className={styles.meta}>
            Atualizada em {formatDateTime(minutes.updatedAt)} por {editorName(minutes.updatedBy)}
          </p>
        )}
      </header>

      {save.done && !save.loading && !save.error && <FormMessage tone="success">Ata salva.</FormMessage>}

      <MinutesEditor
        // Recomeça do que está salvo sempre que a ata muda no banco
        key={minutes?.updatedAt ?? 'nova'}
        initial={draftFromMinutes(minutes)}
        saving={save.loading}
        error={save.error}
        onSave={save.run}
      />

      {minutes && (
        <div className={styles.danger}>
          {remove.error && <FormMessage tone="error">{remove.error}</FormMessage>}
          <ConfirmButton
            label="Excluir ata"
            confirmLabel="Excluir ata de vez"
            disabled={remove.loading}
            onConfirm={() => void remove.run()}
          />
        </div>
      )}
    </div>
  )
}
