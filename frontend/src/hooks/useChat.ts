import { useCallback, useState } from 'react'
import { chatApi, SourceChunk } from '../api/client'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: SourceChunk[]
  ts: number
  loading?: boolean
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sendMessage = useCallback(async (question: string) => {
    if (!question.trim()) return
    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question,
      ts: Date.now(),
    }
    const placeholderId = crypto.randomUUID()
    const placeholder: Message = {
      id: placeholderId,
      role: 'assistant',
      content: '',
      ts: Date.now(),
      loading: true,
    }

    setMessages((prev) => [...prev, userMsg, placeholder])
    setLoading(true)
    setError(null)

    try {
      const { data } = await chatApi.ask(question)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === placeholderId
            ? { ...m, content: data.answer, sources: data.sources, loading: false }
            : m,
        ),
      )
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Something went wrong. Please try again.'
      setError(msg)
      setMessages((prev) => prev.filter((m) => m.id !== placeholderId))
    } finally {
      setLoading(false)
    }
  }, [])

  const clearChat = useCallback(() => {
    setMessages([])
    setError(null)
  }, [])

  return { messages, loading, error, sendMessage, clearChat }
}
