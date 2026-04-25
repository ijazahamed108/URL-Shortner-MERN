import { useMemo, useState } from 'react'
import axios from 'axios'
import {
  Alert,
  Box,
  Button,
  Container,
  CssBaseline,
  Divider,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(
  /\/$/,
  '',
)

function App() {
  const [originalUrl, setOriginalUrl] = useState('')
  const [customCode, setCustomCode] = useState('')
  const [expiryMinutes, setExpiryMinutes] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const canSubmit = useMemo(() => originalUrl.trim().length > 0 && !isLoading, [originalUrl, isLoading])

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setResult(null)

    const payload = {
      originalUrl: originalUrl.trim(),
    }

    if (customCode.trim()) payload.customCode = customCode.trim()
    if (expiryMinutes !== '') payload.expiryMinutes = Number(expiryMinutes)

    setIsLoading(true)
    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/shorten`, payload, {
        headers: { 'Content-Type': 'application/json' },
      })
      setResult(data)
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Request failed'
      setError(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <CssBaseline />
      <Box className="appShell">
        <Container maxWidth="md" className="appContainer">
          <Stack spacing={3}>
            <Box>
              <Typography variant="h3" component="h1" className="title">
                URL Shortener
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Paste a long link, optionally pick a custom code + expiry, and get a short URL.
              </Typography>
            </Box>

            <Paper elevation={0} className="card">
              <Box component="form" onSubmit={onSubmit}>
                <Stack spacing={2}>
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

                  <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
                    {isLoading ? 'Shortening…' : 'Shorten URL'}
                  </Button>
                </Stack>
              </Box>
            </Paper>

            {error ? <Alert severity="error">{error}</Alert> : null}

            {result ? (
              <Paper elevation={0} className="card">
                <Stack spacing={1.25}>
                  <Typography variant="h6">Result</Typography>
                  <Divider />
                  <Typography variant="body2" color="text.secondary">
                    Short URL
                  </Typography>
                  <Typography variant="body1" className="mono">
                    <Link href={result.shortUrl} target="_blank" rel="noreferrer">
                      {result.shortUrl}
                    </Link>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Code: <span className="mono">{result.code}</span>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Expires: {new Date(result.expiresAt).toLocaleString()}
                  </Typography>
                </Stack>
              </Paper>
            ) : null}

            <Typography variant="caption" color="text.secondary">
              API base: <span className="mono">{API_BASE_URL}</span>
            </Typography>
          </Stack>
        </Container>
      </Box>
    </>
  )
}

export default App
