import { useState, type FormEvent } from 'react'
import {
  emptyAgendaItem,
  moveItem,
  progressLabel,
  validateMinutes,
  type AgendaItem,
  type MinutesDraft,
} from '../../domain/minutes'
import { Button } from '../ui/Button'
import { FormMessage } from '../ui/FormMessage'
import { Section } from '../ui/Section'
import { AgendaItemRow } from './AgendaItemRow'
import styles from './Minutes.module.css'

interface MinutesEditorProps {
  initial: MinutesDraft
  saving: boolean
  error: string | null
  onSave: (draft: MinutesDraft) => Promise<boolean>
}

// Edição da ata: pauta em itens + resumo, decisões e encaminhamentos (RF-38, RF-39).
export function MinutesEditor({ initial, saving, error, onSave }: MinutesEditorProps) {
  const [draft, setDraft] = useState<MinutesDraft>(initial)
  const [validation, setValidation] = useState<string | null>(null)

  const change = (patch: Partial<MinutesDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const setItems = (items: AgendaItem[]) => change({ items })
  const updateItem = (index: number, patch: Partial<AgendaItem>) =>
    setItems(draft.items.map((it, i) => (i === index ? { ...it, ...patch } : it)))

  const discussed = draft.items.filter((i) => i.discussed && i.title.trim()).length
  const total = draft.items.filter((i) => i.title.trim()).length

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validateMinutes(draft)
    setValidation(problem)
    if (problem) return
    await onSave(draft)
  }

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      <Section title="Pauta" description={progressLabel(discussed, total)}>
        {draft.items.length > 0 && (
          <ol className={styles.items}>
            {draft.items.map((item, index) => (
              <AgendaItemRow
                key={index}
                item={item}
                index={index}
                isFirst={index === 0}
                isLast={index === draft.items.length - 1}
                onChange={(patch) => updateItem(index, patch)}
                onMove={(delta) => setItems(moveItem(draft.items, index, delta))}
                onRemove={() => setItems(draft.items.filter((_, i) => i !== index))}
              />
            ))}
          </ol>
        )}
        <div className={styles.addRow}>
          <Button variant="soft" className={styles.small} onClick={() => setItems([...draft.items, emptyAgendaItem()])}>
            + Adicionar item na pauta
          </Button>
        </div>
      </Section>

      <Section title="Registro da reunião">
        <div className={styles.form}>
          <label className={styles.field}>
            <span className={styles.label}>Resumo geral</span>
            <textarea
              className={styles.textarea}
              value={draft.summary}
              maxLength={20000}
              placeholder="Como foi a reunião, principais pontos..."
              onChange={(e) => change({ summary: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Decisões</span>
            <textarea
              className={styles.textarea}
              value={draft.decisions}
              maxLength={20000}
              placeholder="O que ficou decidido"
              onChange={(e) => change({ decisions: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Encaminhamentos</span>
            <textarea
              className={styles.textarea}
              value={draft.actionItems}
              maxLength={20000}
              placeholder="Próximos passos: quem faz o quê e até quando"
              onChange={(e) => change({ actionItems: e.target.value })}
            />
          </label>
        </div>
      </Section>

      {(validation ?? error) && <FormMessage tone="error">{validation ?? error}</FormMessage>}

      <div className={styles.actions}>
        <Button type="submit" loading={saving}>
          Salvar ata
        </Button>
      </div>
    </form>
  )
}
