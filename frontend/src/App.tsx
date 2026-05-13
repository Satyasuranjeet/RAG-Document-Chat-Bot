import { Box, CssBaseline, ThemeProvider } from '@mui/material'
import { theme } from './theme'
import Sidebar from './components/Sidebar'
import ChatWindow from './components/ChatWindow'
import { useStatus } from './hooks/useStatus'

export default function App() {
  const { status, docCount, startPolling } = useStatus(2000)

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />

      {/* Full-page gradient background */}
      <Box
        sx={{
          minHeight: '100vh',
          background:
            'radial-gradient(ellipse at 20% 50%, rgba(124,58,237,0.08) 0%, transparent 60%),' +
            'radial-gradient(ellipse at 80% 20%, rgba(6,182,212,0.06) 0%, transparent 50%),' +
            'linear-gradient(180deg, #0A0A0F 0%, #0D0D14 100%)',
        }}
      >
        <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
          {/* Sidebar */}
          <Sidebar status={status} docCount={docCount} onUploadDone={startPolling} />

          {/* Main chat area */}
          <Box
            component="main"
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              height: '100vh',
            }}
          >
            <ChatWindow />
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  )
}
