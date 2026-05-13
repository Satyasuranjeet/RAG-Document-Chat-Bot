import { useState } from 'react'
import {
  Box,
  Divider,
  Drawer,
  IconButton,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  AutoAwesome,
  ChevronLeft,
  Menu,
  Refresh,
  UploadFile,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import UploadZone from './UploadZone'
import StatusBar from './StatusBar'
import { StatusResponse } from '../api/client'

const DRAWER_WIDTH = 300

interface Props {
  status: StatusResponse
  docCount: number
  onUploadDone: () => void
}

function SidebarContent({ status, docCount, onUploadDone }: Props) {
  const [tab, setTab] = useState(0)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo */}
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
        >
          <AutoAwesome sx={{ color: 'primary.light', fontSize: 26 }} />
        </motion.div>
        <Box>
          <Typography variant="h6" sx={{ lineHeight: 1.1 }}>
            RAG Chatbot
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Retrieval Augmented Generation
          </Typography>
        </Box>
      </Box>

      <Divider />
      <StatusBar status={status} docCount={docCount} />

      {/* Tabs */}
      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        sx={{ px: 1.5, pt: 1 }}
        TabIndicatorProps={{ sx: { height: 3, borderRadius: 2 } }}
      >
        <Tab
          icon={<UploadFile fontSize="small" />}
          iconPosition="start"
          label="Upload"
          sx={{ minHeight: 40, textTransform: 'none', fontWeight: 600 }}
        />
        <Tab
          icon={<Refresh fontSize="small" />}
          iconPosition="start"
          label="Replace"
          sx={{ minHeight: 40, textTransform: 'none', fontWeight: 600 }}
        />
      </Tabs>

      <Box sx={{ p: 2, flex: 1, overflowY: 'auto' }}>
        {tab === 0 && (
          <motion.div
            key="upload"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Add a new document to the knowledge base.
            </Typography>
            <UploadZone mode="upload" onDone={onUploadDone} />
          </motion.div>
        )}
        {tab === 1 && (
          <motion.div
            key="reupload"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Replace all existing vectors with a new document.
            </Typography>
            <UploadZone mode="reupload" onDone={onUploadDone} />
          </motion.div>
        )}
      </Box>

      {/* Footer */}
      <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
        <Typography variant="caption" color="text.secondary">
          Powered by ChromaDB · sentence-transformers
        </Typography>
      </Box>
    </Box>
  )
}

export default function Sidebar(props: Props) {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [open, setOpen] = useState(false)

  if (isMobile) {
    return (
      <>
        <IconButton
          onClick={() => setOpen(true)}
          sx={{ position: 'fixed', top: 10, left: 10, zIndex: 1300 }}
        >
          <Menu />
        </IconButton>
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          PaperProps={{
            sx: {
              width: DRAWER_WIDTH,
              bgcolor: 'background.paper',
              backgroundImage: 'none',
            },
          }}
        >
          <Box sx={{ p: 1, textAlign: 'right' }}>
            <IconButton onClick={() => setOpen(false)}>
              <ChevronLeft />
            </IconButton>
          </Box>
          <SidebarContent {...props} />
        </Drawer>
      </>
    )
  }

  return (
    <Box
      component="aside"
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        borderRight: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
      }}
    >
      <SidebarContent {...props} />
    </Box>
  )
}
