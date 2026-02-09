import { Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Layout from './components/Layout'
import Sessions from './pages/Sessions'
import Agents from './pages/Agents'
import Logs from './pages/Logs'
import Settings from './pages/Settings'
import { AuthProvider } from './hooks/useAuth'

function App() {
  const [isEmbedded, setIsEmbedded] = useState(false)

  useEffect(() => {
    // Detectar si estamos en un iframe (embebido en GHL)
    setIsEmbedded(window.self !== window.top)

    // Aplicar clase si está embebido
    if (window.self !== window.top) {
      document.body.classList.add('ghl-embedded')
    }

    // Obtener parámetros de la URL (locationId, etc.)
    const params = new URLSearchParams(window.location.search)
    const locationId = params.get('locationId')

    if (locationId) {
      localStorage.setItem('ghl_location_id', locationId)
    }
  }, [])

  return (
    <AuthProvider>
      <Layout isEmbedded={isEmbedded}>
        <Routes>
          <Route path="/" element={<Navigate to="/sessions" replace />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/agents" element={<Agents />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/app" element={<Navigate to="/sessions" replace />} />
        </Routes>
      </Layout>
    </AuthProvider>
  )
}

export default App
