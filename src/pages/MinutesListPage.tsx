import { Link } from 'react-router'
import { FormMessage } from '../components/ui/FormMessage'
import { Section } from '../components/ui/Section'
import { formatDate } from '../domain/dates'
import { progressLabel } from '../domain/minutes'
import { useMinutesList } from '../hooks/useMinutesList'
import pageStyles from './Page.module.css'
import styles from './MinutesListPage.module.css'

// Todas as atas que a pessoa pode ver (RF-40).
export function MinutesListPage() {
  const { items, loading, error } = useMinutesList()

  return (
    <div className={pageStyles.page}>
      <h1 className={pageStyles.title}>Atas</h1>
      <Section
        title="Atas de reunião"
        description="Pra criar uma ata, abra o evento na agenda e clique em “Ata da reunião”."
      >
        {error && <FormMessage tone="error">{error}</FormMessage>}
        {loading && items.length === 0 ? (
          <p className={styles.empty}>Carregando…</p>
        ) : items.length === 0 ? (
          <p className={styles.empty}>Nenhuma ata ainda.</p>
        ) : (
          <ul className={styles.list}>
            {items.map((item) => (
              <li key={item.eventId}>
                <Link to={`/atas/${item.eventId}`} className={styles.row}>
                  <span className={styles.date}>{formatDate(item.eventStartAt)}</span>
                  <span className={styles.info}>
                    <span className={styles.title}>{item.eventTitle}</span>
                    <span className={styles.progress}>{progressLabel(item.discussedItems, item.totalItems)}</span>
                  </span>
                  <span className={styles.arrow} aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
