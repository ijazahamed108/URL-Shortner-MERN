import { useMemo, useState } from 'react'
import axios from 'axios'
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  CssBaseline,
  Divider,
  IconButton,
  Link,
  Paper,
  Snackbar,
  Stack,
  TextField,
  ThemeProvider,
  Tooltip,
  Typography,
  createTheme,
} from '@mui/material'
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded'
import GitHubIcon from '@mui/icons-material/GitHub'
import LinkedInIcon from '@mui/icons-material/LinkedIn'
import InstagramIcon from '@mui/icons-material/Instagram'
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded'

import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001').replace(
  /\/$/,
  '',
)

const PORTFOLIO_URL = 'https://ijazahamedportfolio.vercel.app/'

const SOCIAL_LINKS = [
  { label: 'GitHub', href: 'https://github.com/ijazahamed108', icon: <GitHubIcon /> },
  {
    label: 'LinkedIn',
    href: 'https://in.linkedin.com/in/ijazhamed108?trk=public_profile_browsemap',
    icon: <LinkedInIcon />,
  },
  { label: 'Instagram', href: 'https://www.instagram.com/ijaz__ahamed/', icon: <InstagramIcon /> },
]

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#38bdf8' },
    secondary: { main: '#a78bfa' },
    background: { default: '#0b1120', paper: 'rgba(17, 25, 40, 0.6)' },
    text: { primary: '#e2e8f0', secondary: '#94a3b8' },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
  },
})

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
    return true
  } catch {
    return false
  }
}

function Footer() {
  return (
    <Box component="footer" className="footer">
      <Container maxWidth="md">
        <Stack spacing={1.5} alignItems="center">
          <Stack direction="row" spacing={1} alignItems="center">
            {SOCIAL_LINKS.map((s) => (
              <Tooltip key={s.label} title={s.label} arrow>
                <IconButton
                  component="a"
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="socialBtn"
                  aria-label={s.label}
                >
                  {s.icon}
                </IconButton>
              </Tooltip>
            ))}
            <Tooltip title="Portfolio" arrow>
              <IconButton
                component="a"
                href={PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="socialBtn"
                aria-label="Portfolio"
              >
                <LanguageRoundedIcon />
              </IconButton>
            </Tooltip>
          </Stack>

          <Button
            component="a"
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            variant="outlined"
            color="primary"
            startIcon={<LanguageRoundedIcon />}
            sx={{ borderRadius: 999, textTransform: 'none' }}
          >
            ijazahamedportfolio.vercel.app
          </Button>

          <Typography variant="caption" color="text.secondary" align="center">
            © {new Date().getFullYear()} Ijaz Ahammad Shaik. All rights reserved.
          </Typography>
        </Stack>
      </Container>
    </Box>
  )
}

function App() {
  const [originalUrl, setOriginalUrl] = useState('')
  const [customCode, setCustomCode] = useState('')
  const [expiryMinutes, setExpiryMinutes] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const canSubmit = useMemo(
    () => originalUrl.trim().length > 0 && !isLoading,
    [originalUrl, isLoading],
  )

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setResult(null)

    const payload = { originalUrl: originalUrl.trim() }
    if (customCode.trim()) payload.customCode = customCode.trim()
    if (expiryMinutes !== '') payload.expiryMinutes = Number(expiryMinutes)

    setIsLoading(true)
    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/shorten`, payload, {
        headers: { 'Content-Type': 'application/json' },
      })
      setResult(data)
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Request failed')
    } finally {
      setIsLoading(false)
    }
  }

  async function onCopy() {
    if (!result?.shortUrl) return
    const ok = await copyText(result.shortUrl)
    if (ok) setCopied(true)
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box className="appShell">
        <span className="blob blob1" aria-hidden="true" />
        <span className="blob blob2" aria-hidden="true" />

        <Container maxWidth="md" className="appContainer">
          <Stack spacing={3}>
            <Stack spacing={1.5} alignItems="center" sx={{ textAlign: 'center' }}>
              <Chip
                icon={<AutoAwesomeRoundedIcon />}
                label="Fast, free & link-friendly"
                size="small"
                className="heroChip"
              />
              <Typography variant="h2" component="h1" className="title">
                URL Shortener
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 560 }}>
                Paste a long link, optionally pick a custom code and expiry, and get a clean short
                URL you can share anywhere.
              </Typography>
            </Stack>

            <Paper elevation={0} className="card">
              <Box component="form" onSubmit={onSubmit}>
                <Stack spacing={2.5}>
                  <TextField
                    label="Original URL"
                    placeholder="https://example.com/some/very/long/path"
                    value={originalUrl}
                    onChange={(e) => setOriginalUrl(e.target.value)}
                    required
                    fullWidth
                    inputMode="url"
                  />

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      label="Custom code (optional)"
                      placeholder="my-link"
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value)}
                      fullWidth
                      helperText="4-32 chars: letters, numbers, _ or -"
                    />
                    <TextField
                      label="Expiry minutes (optional)"
                      placeholder="60"
                      value={expiryMinutes}
                      onChange={(e) => setExpiryMinutes(e.target.value.replace(/[^\d]/g, ''))}
                      fullWidth
                      inputMode="numeric"
                      helperText="Defaults to 7 days if empty"
                    />
                  </Stack>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={!canSubmit}
                    className="submitBtn"
                  >
                    {isLoading ? 'Shortening…' : 'Shorten URL'}
                  </Button>
                </Stack>
              </Box>
            </Paper>

            {error ? <Alert severity="error">{error}</Alert> : null}

            {result ? (
              <Paper elevation={0} className="card resultCard">
                <Stack spacing={1.5}>
                  <Typography variant="h6">Result</Typography>
                  <Divider />
                  <Typography variant="body2" color="text.secondary">
                    Short URL
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center" className="shortUrlRow">
                    <Link
                      href={result.shortUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mono shortUrlText"
                    >
                      {result.shortUrl}
                    </Link>
                    <Tooltip title={copied ? 'Copied!' : 'Copy to clipboard'} arrow>
                      <IconButton
                        onClick={onCopy}
                        size="small"
                        color={copied ? 'success' : 'primary'}
                        aria-label="Copy short URL"
                      >
                        {copied ? (
                          <CheckRoundedIcon fontSize="small" />
                        ) : (
                          <ContentCopyRoundedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Open in new tab" arrow>
                      <IconButton
                        component="a"
                        href={result.shortUrl}
                        target="_blank"
                        rel="noreferrer"
                        size="small"
                        aria-label="Open short URL"
                      >
                        <OpenInNewRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    Code: <span className="mono">{result.code}</span>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Expires: {new Date(result.expiresAt).toLocaleString()}
                  </Typography>
                </Stack>
              </Paper>
            ) : null}

            <Typography variant="caption" color="text.secondary" align="center">
              API base: <span className="mono">{API_BASE_URL}</span>
            </Typography>
          </Stack>
        </Container>

        <Footer />

        <Snackbar
          open={copied}
          autoHideDuration={2000}
          onClose={() => setCopied(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          message="Short URL copied to clipboard"
        />
      </Box>
    </ThemeProvider>
  )
}

export default App
