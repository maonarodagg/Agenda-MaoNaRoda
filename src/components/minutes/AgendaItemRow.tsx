import type { AgendaItem } from '../../domain/minutes'
import styles from './Minutes.module.css'

interface AgendaItemRowProps {
  item: AgendaItem
  index: number
  isFirst: boolean
  isLast: boolean
  onChange: (patch: Partial<AgendaItem>) => void
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
}

// Um item da pauta: título, "discutido" e anotações (RF-38).
export function AgendaItemRow({ item, index, isFirst, isLast, onChange, onMove, onRemove }: AgendaItemRowProps) {
  const n = index + 1
  return (
    <li className={item.discussed ? `${styles.item} ${styles.itemDone}` : styles.item}>
      <div className={styles.itemHeader}>
        <span className={styles.itemNumber}>{n}.</span>
        <input
          className={styles.input}
          value={item.title}
          maxLength={300}
          placeholder="Assunto da pauta"
          aria-label={`Assunto do item ${n}`}
          onChange={(e) => onChange({ title: e.target.value })}
        />
        <label className={styles.check}>
          <input type="checkbox" checked={item.discussed} onChange={(e) => onChange({ discussed: e.target.checked })} />
          Discutido
        </label>
      </div>
      <textarea
        className={styles.textarea}
        value={item.notes}
        maxLength={5000}
        placeholder="Anotações deste item (opcional)"
        aria-label={`Anotações do item ${n}`}
        onChange={(e) => onChange({ notes: e.target.value })}
      />
      <div className={styles.itemActions}>
        <button type="button" className={styles.iconButton} disabled={isFirst} onClick={() => onMove(-1)} aria-label={`Subir item ${n}`}>
          ↑
        </button>
        <button type="button" className={styles.iconButton} disabled={isLast} onClick={() => onMove(1)} aria-label={`Descer item ${n}`}>
          ↓
        </button>
        <button type="button" className={styles.iconButton} onClick={onRemove} aria-label={`Remover item ${n}`}>
          Remover
        </button>
      </div>
    </li>
  )
}
