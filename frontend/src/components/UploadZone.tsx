import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  LinearProgress,
  Typography,
} from '@mui/material'
import { CloudUpload, Refresh } from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import { chatApi } from '../api/client'

interface Props {
  onDone: () => void
  mode?: 'upload' | 'reupload'
}

export default function UploadZone({ onDone, mode = 'upload' }: Props) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = useCallback(
    async (file: File) => {
      setUploading(true)
      setProgress(0)
      setResult(null)
      setError(null)
      try {
        const fn = mode === 'reupload' ? chatApi.reupload : chatApi.upload
        const { data } = await fn(file, setProgress)
        setResult(`✓ ${data.filename} — ${data.chunks_created} chunks indexed`)
        onDone()
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Upload failed'
        setError(msg)
      } finally {
        setUploading(false)
      }
    },
    [mode, onDone],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'text/plain': ['.txt'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    maxFiles: 1,
    disabled: uploading,
    onDropAccepted: ([f]) => handleFile(f),
  })

  return (
    <Box>
      <motion.div
        whileHover={{ scale: uploading ? 1 : 1.01 }}
        transition={{ type: 'spring', stiffness: 300 }}
      >
        <Box
          {...getRootProps()}
          sx={{
            border: '2px dashed',
            borderColor: isDragActive ? 'primary.main' : 'divider',
            borderRadius: 3,
            p: 4,
            textAlign: 'center',
            cursor: uploading ? 'default' : 'pointer',
            transition: 'all 0.2s',
            bgcolor: isDragActive ? 'rgba(124,58,237,0.07)' : 'transparent',
            '&:hover': {
              borderColor: uploading ? 'divider' : 'primary.light',
              bgcolor: uploading ? 'transparent' : 'rgba(124,58,237,0.04)',
            },
          }}
        >
          <input {...getInputProps()} />
          <AnimatePresence mode="wait">
            {uploading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <CircularProgress size={32} sx={{ mb: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Uploading…
                </Typography>
              </motion.div>
            ) : (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {mode === 'reupload' ? (
                  <Refresh sx={{ fontSize: 36, color: 'secondary.main', mb: 1 }} />
                ) : (
                  <CloudUpload sx={{ fontSize: 36, color: 'primary.light', mb: 1 }} />
                )}
                <Typography variant="body2" fontWeight={500}>
                  {isDragActive ? 'Drop it here' : 'Drag & drop or click to browse'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  PDF · TXT · DOCX (max 50 MB)
                </Typography>
              </motion.div>
            )}
          </AnimatePresence>
        </Box>
      </motion.div>

      {uploading && (
        <LinearProgress
          variant="determinate"
          value={progress}
          sx={{ mt: 1, borderRadius: 1 }}
        />
      )}

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Alert severity="success" sx={{ mt: 1.5, borderRadius: 2 }}>
              {result}
            </Alert>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2 }}>
              {error}
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  )
}
