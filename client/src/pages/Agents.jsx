import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { agentsApi, sessionsApi } from '../services/api'

export default function Agents() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(null)
  const queryClient = useQueryClient()

  const { data: agentsData, isLoading } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.getAll().then(res => res.data),
  })

  const { data: sessionsData } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => sessionsApi.getAll().then(res => res.data),
  })

  const { data: statsData } = useQuery({
    queryKey: ['agents-stats'],
    queryFn: () => agentsApi.getStats().then(res => res.data),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => agentsApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['agents']),
  })

  const assignMutation = useMutation({
    mutationFn: ({ agentId, sessionId }) =>
      agentsApi.assign(agentId, { sessionId }),
    onSuccess: () => {
      queryClient.invalidateQueries(['agents'])
      setShowAssignModal(null)
    },
  })

  const unassignMutation = useMutation({
    mutationFn: (id) => agentsApi.unassign(id),
    onSuccess: () => queryClient.invalidateQueries(['agents']),
  })

  if (isLoading) {
    return <div className="text-center py-8">Cargando agentes...</div>
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Agentes</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn btn-primary"
        >
          + Nuevo Agente
        </button>
      </div>

      {/* Estadísticas */}
      {statsData?.stats && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="card text-center">
            <div className="text-3xl font-bold text-indigo-600">
              {statsData.stats.totalAgents}
            </div>
            <div className="text-sm text-gray-500">Total Agentes</div>
          </div>
          <div className="card text-center">
            <div className="text-3xl font-bold text-green-600">
              {statsData.stats.agentsWithSession}
            </div>
            <div className="text-sm text-gray-500">Con WhatsApp</div>
          </div>
          <div className="card text-center">
            <div className="text-3xl font-bold text-yellow-600">
              {statsData.stats.agentsWithoutSession}
            </div>
            <div className="text-sm text-gray-500">Sin Asignar</div>
          </div>
          <div className="card text-center">
            <div className="text-3xl font-bold text-blue-600">
              {statsData.stats.activeSessions}
            </div>
            <div className="text-sm text-gray-500">Sesiones Activas</div>
          </div>
        </div>
      )}

      {/* Lista de agentes */}
      <div className="card">
        {agentsData?.agents?.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No hay agentes configurados. Los agentes se sincronizan desde tu cuenta de GHL.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4">Nombre</th>
                <th className="text-left py-3 px-4">Email</th>
                <th className="text-left py-3 px-4">WhatsApp Asignado</th>
                <th className="text-left py-3 px-4">Estado</th>
                <th className="text-right py-3 px-4">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {agentsData?.agents?.map((agent) => (
                <tr key={agent.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="font-medium">{agent.name || 'Sin nombre'}</div>
                    {agent.is_default && (
                      <span className="text-xs text-indigo-600">(Por defecto)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-600">{agent.email || '-'}</td>
                  <td className="py-3 px-4">
                    {agent.session_name ? (
                      <div>
                        <span className="font-medium">{agent.session_name}</span>
                        {agent.phone_number && (
                          <span className="text-gray-500 text-sm ml-2">
                            ({agent.phone_number})
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">No asignado</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {agent.session_status === 'WORKING' ? (
                      <span className="status-badge status-working">Activo</span>
                    ) : agent.session_name ? (
                      <span className="status-badge status-disconnected">Desconectado</span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => setShowAssignModal(agent)}
                        className="btn btn-primary text-sm"
                      >
                        {agent.session_name ? 'Cambiar' : 'Asignar'}
                      </button>
                      {agent.session_name && (
                        <button
                          onClick={() => unassignMutation.mutate(agent.id)}
                          disabled={unassignMutation.isPending}
                          className="btn btn-secondary text-sm"
                        >
                          Quitar
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (confirm('¿Eliminar este agente?')) {
                            deleteMutation.mutate(agent.id)
                          }
                        }}
                        disabled={deleteMutation.isPending}
                        className="btn btn-danger text-sm"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal crear agente */}
      {showCreateModal && (
        <CreateAgentModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            queryClient.invalidateQueries(['agents'])
            setShowCreateModal(false)
          }}
        />
      )}

      {/* Modal asignar sesión */}
      {showAssignModal && (
        <AssignSessionModal
          agent={showAssignModal}
          sessions={sessionsData?.sessions || []}
          onClose={() => setShowAssignModal(null)}
          onAssign={(sessionId) =>
            assignMutation.mutate({ agentId: showAssignModal.id, sessionId })
          }
          isPending={assignMutation.isPending}
        />
      )}
    </div>
  )
}

function CreateAgentModal({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    ghlUserId: '',
    name: '',
    email: '',
  })

  const mutation = useMutation({
    mutationFn: (data) => agentsApi.create(data),
    onSuccess,
  })

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-bold mb-4">Nuevo Agente</h3>

        <div className="space-y-4">
          <div>
            <label className="label">ID de Usuario GHL *</label>
            <input
              type="text"
              value={formData.ghlUserId}
              onChange={(e) => setFormData({ ...formData, ghlUserId: e.target.value })}
              placeholder="ID del usuario en GoHighLevel"
              className="input"
            />
          </div>
          <div>
            <label className="label">Nombre</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Nombre del agente"
              className="input"
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="email@ejemplo.com"
              className="input"
            />
          </div>
        </div>

        <div className="flex gap-3 justify-end mt-6">
          <button onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button
            onClick={() => mutation.mutate(formData)}
            disabled={!formData.ghlUserId || mutation.isPending}
            className="btn btn-primary"
          >
            {mutation.isPending ? 'Creando...' : 'Crear'}
          </button>
        </div>

        {mutation.error && (
          <p className="text-red-600 text-sm mt-2">
            Error: {mutation.error.response?.data?.error || mutation.error.message}
          </p>
        )}
      </div>
    </div>
  )
}

function AssignSessionModal({ agent, sessions, onClose, onAssign, isPending }) {
  const [selectedSession, setSelectedSession] = useState(agent.whatsapp_session_id || '')

  const activeSessions = sessions.filter(s => s.status === 'WORKING')

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-bold mb-4">
          Asignar WhatsApp a {agent.name || 'Agente'}
        </h3>

        {activeSessions.length === 0 ? (
          <div className="text-center py-4 text-gray-500">
            No hay sesiones de WhatsApp activas. Conecta un número primero.
          </div>
        ) : (
          <div className="space-y-3">
            {activeSessions.map((session) => (
              <label
                key={session.id}
                className={`flex items-center p-3 border rounded-lg cursor-pointer ${
                  selectedSession === session.id
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="session"
                  value={session.id}
                  checked={selectedSession === session.id}
                  onChange={(e) => setSelectedSession(parseInt(e.target.value))}
                  className="mr-3"
                />
                <div>
                  <div className="font-medium">{session.session_name}</div>
                  <div className="text-sm text-gray-500">
                    {session.phone_number || 'Número no disponible'}
                  </div>
                </div>
              </label>
            ))}
          </div>
        )}

        <div className="flex gap-3 justify-end mt-6">
          <button onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button
            onClick={() => onAssign(selectedSession)}
            disabled={!selectedSession || isPending}
            className="btn btn-primary"
          >
            {isPending ? 'Asignando...' : 'Asignar'}
          </button>
        </div>
      </div>
    </div>
  )
}
