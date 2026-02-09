import { createContext, useContext, useState, useEffect } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [locationId, setLocationId] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Obtener locationId de localStorage o URL
    const storedLocationId = localStorage.getItem('ghl_location_id')
    const params = new URLSearchParams(window.location.search)
    const urlLocationId = params.get('locationId')

    const finalLocationId = urlLocationId || storedLocationId

    if (finalLocationId) {
      setLocationId(finalLocationId)
      localStorage.setItem('ghl_location_id', finalLocationId)
    }

    // Verificar token de sesión
    const sessionToken = localStorage.getItem('session_token')
    if (sessionToken) {
      try {
        const decoded = JSON.parse(atob(sessionToken))
        if (decoded.exp > Date.now()) {
          setUser(decoded)
        } else {
          localStorage.removeItem('session_token')
        }
      } catch (e) {
        localStorage.removeItem('session_token')
      }
    }

    setLoading(false)
  }, [])

  const login = (sessionToken) => {
    localStorage.setItem('session_token', sessionToken)
    const decoded = JSON.parse(atob(sessionToken))
    setUser(decoded)
    setLocationId(decoded.locationId)
  }

  const logout = () => {
    localStorage.removeItem('session_token')
    localStorage.removeItem('ghl_location_id')
    setUser(null)
    setLocationId(null)
  }

  return (
    <AuthContext.Provider value={{ user, locationId, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
