import { useCallback, useEffect, useRef, useState } from 'react'
import { chatApi, StatusResponse } from '../api/client'

export function useStatus(pollInterval = 2000) {
  const [status, setStatus] = useState<StatusResponse>({
    uploading: false,
    vectorizing: false,
    ready: false,
  })
  const [docCount, setDocCount] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchOnce = useCallback(async (): Promise<StatusResponse> => {
    try {
      const [s, h] = await Promise.all([chatApi.status(), chatApi.health()])
      setStatus(s.data)
      setDocCount(h.data.documents_in_db)
      return s.data
    } catch {
      return { uploading: false, vectorizing: false, ready: false }
    }
  }, [])

  const stopPolling = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  // Start polling only when called (e.g. after upload).
  // Automatically stops once ready: true is returned.
  const startPolling = useCallback(() => {
    stopPolling() // clear any previous timer
    timerRef.current = setInterval(async () => {
      const s = await fetchOnce()
      if (s.ready) stopPolling()
    }, pollInterval)
  }, [fetchOnce, stopPolling, pollInterval])

  // Single fetch on mount — no recurring interval
  useEffect(() => {
    fetchOnce()
    return stopPolling
  }, [fetchOnce, stopPolling])

  return { status, docCount, startPolling }
}
