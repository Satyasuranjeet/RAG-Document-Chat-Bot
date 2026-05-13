import { Box, Chip, Tooltip, Typography } from '@mui/material'
import {
  CheckCircle,
  CloudUpload,
  HourglassTop,
  Storage,
  Warning,
} from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import { StatusResponse } from '../api/client'

interface Props {
  status: StatusResponse
  docCount: number
}

export default function StatusBar({ status, docCount }: Props) {
  const getChip = () => {
    if (status.uploading)
      return { label: 'Uploading…', color: 'warning' as const, icon: <CloudUpload fontSize="small" /> }
    if (status.vectorizing)
      return { label: 'Vectorizing…', color: 'info' as const, icon: <HourglassTop fontSize="small" /> }
    if (status.ready)
      return { label: 'Ready', color: 'success' as const, icon: <CheckCircle fontSize="small" /> }
    return { label: 'No document', color: 'default' as const, icon: <Warning fontSize="small" /> }
  }

  const chip = getChip()

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={chip.label}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.2 }}
        >
          <Chip
            size="small"
            label={chip.label}
            color={chip.color}
            icon={chip.icon}
            sx={{ fontWeight: 600 }}
          />
        </motion.div>
      </AnimatePresence>

      <Tooltip title="Vectors in database">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Storage sx={{ fontSize: 14, color: 'text.secondary' }} />
          <Typography variant="caption" color="text.secondary">
            {docCount} chunk{docCount !== 1 ? 's' : ''} indexed
          </Typography>
        </Box>
      </Tooltip>

      {(status.uploading || status.vectorizing) && (
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          style={{ marginLeft: 'auto' }}
        >
          <Typography variant="caption" color="text.secondary">
            Processing…
          </Typography>
        </motion.div>
      )}
    </Box>
  )
}
