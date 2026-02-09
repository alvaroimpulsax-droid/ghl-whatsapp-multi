import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { sessionsApi } from '../services/api'

export default function Sessions() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showQRModal, setShowQRModal] = useState(null)
  const [newSessionName, setNewSessionName] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading, error } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => sessionsApi.getAll().then(res => res.data),
    refetchInterval: 5000, // Refrescar cada 5 segundos
  })

  const createMutation = useMutation({
    mutationFn: (name) => sessionsApi.create({ name }),
    onSuccess: () => {
      queryClient.invalidateQueries(['sessions'])
      setShowCreateModal(false)
      setNewSessionName('')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (name) => sessionsApi.delete(name),
    onSuccess: () => queryClient.invalidateQueries(['sessions']),
  })

  const startMutation = useMutation({
    mutationFn: (name) => sessionsApi.start(name),
    onSuccess: () => queryClient.invalidateQueries(['sessions']),
  })

  const stopMutation = useMutation({
    mutationFn: (name) => sessionsApi.stop(name),
    onSuccess: () => queryClient.invalidateQueries(['sessions']),
  })

  const getStatusBadge = (status) => {
    switch (status) {
      case 'WORKING':
        return <span className="status-badge status-working">Conectado</span>
      case 'SCAN_QR_CODE':
        return <span className="status-badge status-scan">Escanear QR</span>
      case 'STARTING':
        return <span className="status-badge status-scan">Iniciando...</span>
      default:
        return <span className="status-badge status-disconnected">Desconectado</span>
    }
  }

  if (isLoading) {
    return <div className="text-center py-8">Cargando sesiones...</div>
  }

  if (error) {
    return (
      <div className="bg-red-50 text-red-600 p-4 rounded-lg">
        Error cargando sesiones: {error.message}
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Sesiones de WhatsApp</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn btn-primary"
        >
          + Nueva Sesión
        </button>
      </div>

      {/* Lista de sesiones */}
      <div className="card">
        {data?.sessions?.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No hay sesiones configuradas. Crea una nueva sesión para empezar.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">Nombre</th>
                <th className="text-left py-3 px-4">Teléfono</th>
                <th className="text-left py-3 px-4">Estado</th>
                <th className="text-right py-3 px-4">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {data?.sessions?.map((session) => (
                <tr key={session.session_name} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium">{session.session_name}</td>
                  <td className="py-3 px-4">
                    {session.phone_number || '-'}
                  </td>
                  <td className="py-3 px-4">
                    {getStatusBadge(session.status || session.wahaStatus)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex gap-2 justify-end">
                      {session.status === 'SCAN_QR_CODE' && (
                        <button
                          onClick={() => setShowQRModal(session.session_name)}
                          className="btn btn-primary text-sm"
                        >
                          Ver QR
                        </button>
                      )}
                      {session.status === 'STOPPED' || session.status === 'disconnected' ? (
                        <button
                          onClick={() => startMutation.mutate(session.session_name)}
                          disabled={startMutation.isPending}
                          className="btn btn-success text-sm"
                        >
                          Iniciar
                        </button>
                      ) : session.status === 'WORKING' ? (
                        <button
                          onClick={() => stopMutation.mutate(session.session_name)}
                          disabled={stopMutation.isPending}
                          className="btn btn-secondary text-sm"
                        >
                          Detener
                        </button>
                      ) : null}
                      {session.session_name !== 'default' && (
                        <button
                          onClick={() => {
                            if (confirm('¿Eliminar esta sesión?')) {
                              deleteMutation.mutate(session.session_name)
                            }
                          }}
                          disabled={deleteMutation.isPending}
                          className="btn btn-danger text-sm"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal crear sesión */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Nueva Sesión de WhatsApp</h3>
            <div className="mb-4">
              <label className="label">Nombre de la sesión</label>
              <input
                type="text"
                value={newSessionName}
                onChange={(e) => setNewSessionName(e.target.value)}
                placeholder="ej: ventas, soporte, agente-juan"
                className="input"
              />
              <p className="text-sm text-gray-500 mt-1">
                Usa un nombre descriptivo para identificar el número
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn btn-secondary"
              >
                Cancelar
              </button>
              <button
                onClick={() => createMutation.mutate(newSessionName)}
                disabled={!newSessionName || createMutation.isPending}
                className="btn btn-primary"
              >
                {createMutation.isPending ? 'Creando...' : 'Crear'}
              </button>
            </div>
            {createMutation.error && (
              <p className="text-red-600 text-sm mt-2">
                Error: {createMutation.error.response?.data?.error || createMutation.error.message}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal QR Code */}
      {showQRModal && (
        <QRModal
          sessionName={showQRModal}
          onClose={() => setShowQRModal(null)}
        />
      )}
    </div>
  )
}

function QRModal({ sessionName, onClose }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['qr', sessionName],
    queryFn: () => sessionsApi.getQR(sessionName).then(res => res.data),
    refetchInterval: 20000, // El QR expira cada ~20 segundos
  })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-bold mb-4">Escanear código QR</h3>
        <p className="text-sm text-gray-600 mb-4">
          Abre WhatsApp en tu teléfono → Configuración → Dispositivos vinculados → Vincular dispositivo
        </p>

        <div className="flex justify-center mb-4">
          {isLoading ? (
            <div className="w-64 h-64 bg-gray-100 flex items-center justify-center">
              Cargando QR...
            </div>
          ) : error ? (
            <div className="w-64 h-64 bg-red-50 flex items-center justify-center text-red-600 text-center p-4">
              Error cargando QR. La sesión puede estar ya conectada.
            </div>
          ) : data?.qr?.value ? (
            <div className="p-4 bg-white border rounded">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(data.qr.value)}`}
                alt="QR Code"
                className="w-48 h-48"
              />
            </div>
          ) : (
            <div className="w-64 h-64 bg-gray-100 flex items-center justify-center text-gray-500">
              QR no disponible
            </div>
          )}
        </div>

        <div className="flex gap-3 justify-between">
          <button
            onClick={() => refetch()}
            className="btn btn-secondary"
          >
            Refrescar QR
          </button>
          <button
            onClick={onClose}
            className="btn btn-primary"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
