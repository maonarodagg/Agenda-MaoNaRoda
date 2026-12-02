import type { Minutes, MinutesDraft, MinutesListItem } from '../domain/minutes'
import { supabase } from '../lib/supabase'

// Ata do evento, ou null se ainda não existe. A RLS só devolve se a pessoa vê o evento.
export async function getMinutes(eventId: string): Promise<Minutes | null> {
  const { data, error } = await supabase
    .from('meeting_minutes')
    .select(
      'id, event_id, summary, decisions, action_items, updated_at, updated_by, items:minute_agenda_items(title, discussed, notes, position)',
    )
    .eq('event_id', eventId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  return {
    id: data.id,
    eventId: data.event_id,
    summary: data.summary ?? '',
    decisions: data.decisions ?? '',
    actionItems: data.action_items ?? '',
    updatedAt: data.updated_at,
    updatedBy: data.updated_by,
    items: [...data.items]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ title: i.title, discussed: i.discussed, notes: i.notes ?? '' })),
  }
}

// Cria ou atualiza a ata com a pauta (uma transação no banco).
export async function saveMinutes(eventId: string, d: MinutesDraft): Promise<void> {
  const { error } = await supabase.rpc('save_minutes', {
    p_event_id: eventId,
    p_items: d.items.map((i) => ({ title: i.title.trim(), discussed: i.discussed, notes: i.notes.trim() })),
    p_summary: d.summary.trim() || undefined,
    p_decisions: d.decisions.trim() || undefined,
    p_action_items: d.actionItems.trim() || undefined,
  })
  if (error) throw error
}

export async function deleteMinutes(eventId: string): Promise<void> {
  const { data, error } = await supabase.from('meeting_minutes').delete().eq('event_id', eventId).select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('not_found')
}

// Todas as atas que a pessoa pode ver, da reunião mais recente pra mais antiga (RF-40).
export async function listMinutes(): Promise<MinutesListItem[]> {
  const { data, error } = await supabase
    .from('meeting_minutes')
    .select('event_id, updated_at, event:events!inner(title, start_at, end_at, all_day), items:minute_agenda_items(discussed)')
  if (error) throw error

  return data
    .map((row) => ({
      eventId: row.event_id,
      eventTitle: row.event.title,
      eventStartAt: row.event.start_at,
      eventEndAt: row.event.end_at,
      eventAllDay: row.event.all_day,
      totalItems: row.items.length,
      discussedItems: row.items.filter((i) => i.discussed).length,
      updatedAt: row.updated_at,
    }))
    .sort((a, b) => b.eventStartAt.localeCompare(a.eventStartAt))
}
