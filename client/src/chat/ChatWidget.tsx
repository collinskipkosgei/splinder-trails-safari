import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, LoaderCircle } from 'lucide-react'
import './chat.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const SESSION_KEY = 'savanna_chat_session'
const CONVERSATION_KEY = 'savanna_chat_conversation'
const TOKEN_KEY = 'savanna_customer_token'

type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hello. Welcome to SavannaTrails. I can help with safari packages, destinations, prices, bookings and payments. What would you like to know?'
    }
  ])
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [conversationId, setConversationId] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let session = localStorage.getItem(SESSION_KEY)
    if (!session) {
      session = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      localStorage.setItem(SESSION_KEY, session)
    }

    setSessionId(session)
    setConversationId(localStorage.getItem(CONVERSATION_KEY) || '')
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading, open])

  async function sendMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const text = message.trim()

    if (!text || loading || !sessionId) return

    setError('')
    setMessages(previous => [...previous, { role: 'user', content: text }])
    setMessage('')
    setLoading(true)

    try {
      const token = localStorage.getItem(TOKEN_KEY)
      const endpoint = token ? '/customer/chat' : '/chat'

      const response = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message: text,
          sessionId,
          ...(conversationId ? { conversationId } : {})
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to contact the assistant.')
      }

      if (data.conversationId) {
        setConversationId(data.conversationId)
        localStorage.setItem(CONVERSATION_KEY, data.conversationId)
      }

      setMessages(previous => [
        ...previous,
        { role: 'assistant', content: data.answer }
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  function startNewChat() {
    setConversationId('')
    localStorage.removeItem(CONVERSATION_KEY)
    setMessages([{
      role: 'assistant',
      content: 'Hello. Welcome to SavannaTrails. How can I help you plan your safari?'
    }])
    setError('')
  }

  return (
    <div className="savanna-chat">
      {open && (
        <section className="savanna-chat-panel" aria-label="SavannaTrails AI assistant">
          <header className="savanna-chat-header">
            <div>
              <strong>SavannaTrails Assistant</strong>
              <span>AI safari support</span>
            </div>
            <div className="savanna-chat-header-actions">
              <button type="button" onClick={startNewChat} title="New chat">New</button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close chat">
                <X size={20} />
              </button>
            </div>
          </header>

          <div className="savanna-chat-messages">
            {messages.map((item, index) => (
              <div key={index} className={`savanna-chat-message ${item.role}`}>
                {item.content}
              </div>
            ))}

            {loading && (
              <div className="savanna-chat-message assistant savanna-chat-loading">
                <LoaderCircle size={16} className="savanna-chat-spinner" />
                Thinking...
              </div>
            )}

            {error && <p className="savanna-chat-error">{error}</p>}
            <div ref={bottomRef} />
          </div>

          <form className="savanna-chat-form" onSubmit={sendMessage}>
            <input
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Ask about safaris..."
              maxLength={2000}
              aria-label="Your message"
              disabled={loading}
            />
            <button type="submit" disabled={loading || !message.trim()} aria-label="Send message">
              <Send size={18} />
            </button>
          </form>
          <p className="savanna-chat-note">AI responses may need confirmation from our team.</p>
        </section>
      )}

      <button
        type="button"
        className="savanna-chat-launcher"
        onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Close chat assistant' : 'Open chat assistant'}
      >
        {open ? <X size={25} /> : <MessageCircle size={25} />}
      </button>
    </div>
  )
}
