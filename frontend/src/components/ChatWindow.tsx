import { useEffect, useRef, useState, KeyboardEvent } from 'react'
import {
  Alert,
  Box,
  Fab,
  IconButton,
  InputAdornment,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { AutoAwesome, DeleteSweep, Send } from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import MessageBubble from './MessageBubble'
import { useChat } from '../hooks/useChat'

const SUGGESTIONS = [
  'What is this document about?',
  'Summarise the key points',
  'What are the main conclusions?',
  'List all important dates or numbers',
]

export default function ChatWindow() {
  const { messages, loading, error, sendMessage, clearChat } = useChat()
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const q = input.trim()
    if (!q || loading) return
    setInput('')
    sendMessage(q)
  }

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        position: 'relative',
      }}
    >
      {/* Messages area */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: { xs: 1.5, sm: 3 },
          py: 2,
          '&::-webkit-scrollbar': { width: 5 },
          '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: 'rgba(255,255,255,0.1)',
            borderRadius: 10,
          },
        }}
      >
        {/* Welcome state */}
        <AnimatePresence>
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4 }}
            >
              <Box
                sx={{
                  textAlign: 'center',
                  py: 8,
                  px: 2,
                }}
              >
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 3, repeat: Infinity, repeatDelay: 2 }}
                  style={{ display: 'inline-block' }}
                >
                  <AutoAwesome sx={{ fontSize: 52, color: 'primary.light', mb: 2 }} />
                </motion.div>
                <Typography variant="h5" fontWeight={700} gutterBottom>
                  Ask your document anything
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                  Upload a document first, then type your question below.
                </Typography>
                {/* Suggestion chips */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
                  {SUGGESTIONS.map((s) => (
                    <motion.div key={s} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}>
                      <Box
                        onClick={() => sendMessage(s)}
                        sx={{
                          px: 2,
                          py: 0.8,
                          borderRadius: 5,
                          border: '1px solid',
                          borderColor: 'divider',
                          cursor: 'pointer',
                          fontSize: '0.82rem',
                          color: 'text.secondary',
                          transition: 'all 0.2s',
                          '&:hover': {
                            borderColor: 'primary.light',
                            color: 'primary.light',
                            bgcolor: 'rgba(124,58,237,0.06)',
                          },
                        }}
                      >
                        {s}
                      </Box>
                    </motion.div>
                  ))}
                </Box>
              </Box>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages */}
        {messages.map((msg, i) => (
          <MessageBubble key={msg.id} message={msg} index={i} />
        ))}

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                {error}
              </Alert>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </Box>

      {/* Clear button */}
      {messages.length > 0 && (
        <Tooltip title="Clear chat">
          <Fab
            size="small"
            onClick={clearChat}
            sx={{
              position: 'absolute',
              top: 12,
              right: 12,
              bgcolor: 'rgba(255,255,255,0.05)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
              boxShadow: 'none',
            }}
          >
            <DeleteSweep fontSize="small" />
          </Fab>
        </Tooltip>
      )}

      {/* Input bar */}
      <Box
        sx={{
          px: { xs: 1.5, sm: 3 },
          py: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <TextField
          fullWidth
          multiline
          maxRows={4}
          placeholder="Ask a question about your document…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={loading}
          variant="outlined"
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 3,
              bgcolor: 'rgba(255,255,255,0.03)',
              '& fieldset': { borderColor: 'divider' },
              '&:hover fieldset': { borderColor: 'primary.dark' },
              '&.Mui-focused fieldset': { borderColor: 'primary.main' },
            },
          }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <motion.div whileTap={{ scale: 0.9 }}>
                  <IconButton
                    onClick={handleSend}
                    disabled={!input.trim() || loading}
                    sx={{
                      bgcolor: input.trim() && !loading ? 'primary.main' : 'transparent',
                      color: input.trim() && !loading ? '#fff' : 'text.secondary',
                      transition: 'all 0.2s',
                      '&:hover': { bgcolor: 'primary.dark' },
                      '&.Mui-disabled': { color: 'text.secondary' },
                    }}
                  >
                    <Send fontSize="small" />
                  </IconButton>
                </motion.div>
              </InputAdornment>
            ),
          }}
        />
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
          Press <strong>Enter</strong> to send · <strong>Shift + Enter</strong> for new line
        </Typography>
      </Box>
    </Box>
  )
}
