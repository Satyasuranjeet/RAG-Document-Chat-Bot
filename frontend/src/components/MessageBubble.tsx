import { useState } from 'react'
import {
  Avatar,
  Box,
  Chip,
  Collapse,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  AutoAwesome,
  ExpandLess,
  ExpandMore,
  Person,
  VerifiedRounded,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import { Message } from '../hooks/useChat'

interface Props {
  message: Message
  index: number
}

function TypingDots() {
  return (
    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', py: 0.5 }}>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: '#A78BFA',
          }}
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </Box>
  )
}

export default function MessageBubble({ message, index }: Props) {
  const isUser = message.role === 'user'
  const [showSources, setShowSources] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, delay: index * 0.03, type: 'spring', stiffness: 200 }}
    >
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          mb: 2.5,
          flexDirection: isUser ? 'row-reverse' : 'row',
          alignItems: 'flex-start',
        }}
      >
        {/* Avatar */}
        <Avatar
          sx={{
            width: 32,
            height: 32,
            bgcolor: isUser ? 'primary.dark' : 'secondary.dark',
            flexShrink: 0,
          }}
        >
          {isUser ? (
            <Person sx={{ fontSize: 18 }} />
          ) : (
            <AutoAwesome sx={{ fontSize: 16 }} />
          )}
        </Avatar>

        {/* Bubble */}
        <Box sx={{ maxWidth: '78%', minWidth: 60 }}>
          <Box
            sx={{
              px: 2,
              py: 1.5,
              borderRadius: isUser ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
              bgcolor: isUser
                ? 'rgba(124,58,237,0.18)'
                : 'rgba(255,255,255,0.04)',
              border: '1px solid',
              borderColor: isUser
                ? 'rgba(124,58,237,0.3)'
                : 'rgba(255,255,255,0.07)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {message.loading ? (
              <TypingDots />
            ) : (
              <Typography
                component="div"
                variant="body1"
                sx={{
                  color: 'text.primary',
                  '& p': { m: 0 },
                  '& p + p': { mt: 1 },
                  '& code': {
                    bgcolor: 'rgba(0,0,0,0.3)',
                    px: 0.8,
                    py: 0.2,
                    borderRadius: 1,
                    fontSize: '0.85em',
                    fontFamily: 'monospace',
                  },
                  '& pre': {
                    bgcolor: 'rgba(0,0,0,0.4)',
                    p: 1.5,
                    borderRadius: 2,
                    overflowX: 'auto',
                    fontSize: '0.85em',
                  },
                  '& ul, & ol': { pl: 2.5, my: 0.5 },
                  '& strong': { color: 'primary.light' },
                }}
              >
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </Typography>
            )}
          </Box>

          {/* Timestamp */}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ px: 1, display: 'block', mt: 0.3, textAlign: isUser ? 'right' : 'left' }}
          >
            {new Date(message.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Typography>

          {/* Sources toggle */}
          {!isUser && message.sources && message.sources.length > 0 && !message.loading && (
            <Box sx={{ mt: 0.5 }}>
              <Chip
                size="small"
                icon={showSources ? <ExpandLess /> : <ExpandMore />}
                label={`${message.sources.length} source${message.sources.length > 1 ? 's' : ''}`}
                onClick={() => setShowSources((p) => !p)}
                variant="outlined"
                sx={{ borderColor: 'divider', cursor: 'pointer' }}
              />
              <Collapse in={showSources}>
                <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {message.sources.map((s, i) => (
                    <Box
                      key={i}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: 'rgba(6,182,212,0.05)',
                        border: '1px solid rgba(6,182,212,0.15)',
                        fontSize: '0.78rem',
                      }}
                    >
                      <Box sx={{ display: 'flex', gap: 1, mb: 0.5, alignItems: 'center' }}>
                        <Tooltip title="Similarity score">
                          <Chip
                            size="small"
                            icon={<VerifiedRounded sx={{ fontSize: '12px !important' }} />}
                            label={`${(s.similarity * 100).toFixed(0)}%`}
                            color="info"
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        </Tooltip>
                        {s.metadata?.filename && (
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {s.metadata.filename}
                          </Typography>
                        )}
                      </Box>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', lineHeight: 1.5 }}
                      >
                        {s.text}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Collapse>
            </Box>
          )}
        </Box>
      </Box>
    </motion.div>
  )
}
