import { listMinutes } from '../services/minutes'
import { useAsyncData } from './useAsyncData'

// Lista de atas que a pessoa pode ver (RF-40).
export function useMinutesList() {
  const { data, loading, error } = useAsyncData(listMinutes, 'Não foi possível carregar as atas.')
  return { items: data ?? [], loading, error }
}
