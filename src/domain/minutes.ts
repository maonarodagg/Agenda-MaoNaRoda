// Ata de reunião (RF-37 a RF-41). Sem React, sem Supabase.

export interface AgendaItem {
  title: string
  discussed: boolean
  notes: string
}

export interface MinutesDraft {
  summary: string
  decisions: string
  actionItems: string
  items: AgendaItem[]
}

export interface Minutes extends MinutesDraft {
  id: string
  eventId: string
  updatedAt: string
  updatedBy: string | null
}

export interface MinutesListItem {
  eventId: string
  eventTitle: string
  eventStartAt: string
  eventEndAt: string
  eventAllDay: boolean
  totalItems: number
  discussedItems: number
  updatedAt: string
}

export function emptyMinutesDraft(): MinutesDraft {
  return { summary: '', decisions: '', actionItems: '', items: [] }
}

export function draftFromMinutes(m: Minutes | null): MinutesDraft {
  if (!m) return emptyMinutesDraft()
  return { summary: m.summary, decisions: m.decisions, actionItems: m.actionItems, items: m.items }
}

export function emptyAgendaItem(): AgendaItem {
  return { title: '', discussed: false, notes: '' }
}

// Move o item de lugar na pauta (delta -1 sobe, +1 desce).
export function moveItem(items: AgendaItem[], index: number, delta: -1 | 1): AgendaItem[] {
  const target = index + delta
  if (target < 0 || target >= items.length) return items
  const next = [...items]
  const current = next[index]
  const other = next[target]
  if (!current || !other) return items
  next[index] = other
  next[target] = current
  return next
}

export function progressLabel(discussed: number, total: number): string {
  if (total === 0) return 'Sem itens de pauta'
  return `${discussed}/${total} ${total === 1 ? 'item discutido' : 'itens discutidos'}`
}

// Devolve a mensagem de erro, ou null se dá pra salvar.
export function validateMinutes(d: MinutesDraft): string | null {
  const tooLong = d.items.find((i) => i.title.trim().length > 300)
  if (tooLong) return 'Título de item muito longo (máximo 300 caracteres).'
  const notesWithoutTitle = d.items.find((i) => !i.title.trim() && i.notes.trim())
  if (notesWithoutTitle) return 'Um item da pauta tem anotações mas está sem título.'
  return null
}
