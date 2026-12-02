import { useCallback } from 'react'
import type { CalendarEvent } from '../domain/events'
import type { Minutes, MinutesDraft } from '../domain/minutes'
import { getEventById } from '../services/events'
import { deleteMinutes, getMinutes, saveMinutes } from '../services/minutes'
import { useAsyncAction } from './useAsyncAction'
import { useAsyncData } from './useAsyncData'

interface MinutesPageData {
  event: CalendarEvent | null
  minutes: Minutes | null
}

const saveMessage = () => 'Não foi possível salvar a ata. Tente de novo.'
const deleteMessage = () => 'Não foi possível excluir a ata.'

// Evento + ata dele, com salvar e excluir (RF-37 a RF-41).
export function useMinutes(eventId: string) {
  const load = useCallback(async (): Promise<MinutesPageData> => {
    const [event, minutes] = await Promise.all([getEventById(eventId), getMinutes(eventId)])
    return { event, minutes }
  }, [eventId])

  const { data, loading, error, reload } = useAsyncData(load, 'Não foi possível carregar a ata.')

  const save = useCallback(
    async (draft: MinutesDraft) => {
      await saveMinutes(eventId, draft)
      reload()
    },
    [eventId, reload],
  )
  const remove = useCallback(async () => {
    await deleteMinutes(eventId)
    reload()
  }, [eventId, reload])

  return {
    event: data?.event ?? null,
    minutes: data?.minutes ?? null,
    loading,
    error,
    save: useAsyncAction(save, saveMessage),
    remove: useAsyncAction(remove, deleteMessage),
  }
}
