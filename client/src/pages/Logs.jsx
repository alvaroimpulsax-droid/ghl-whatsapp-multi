import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { logsApi } from '../services/api'

export default function Logs() {
  const [filters, setFilters] = useState({
    limit: 50,
    direction: '',
    status: '',
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['logs', filters],
    queryFn: () => logsApi.getAll(filters).then(res => res.data),
    refetchInterval: 10000,
  })

  const { data: statsData } = useQuery({
    queryKey: ['logs-stats'],
    queryFn: () => logsApi.getStats(7).then(res => res.data),
  })

  const formatDate = (dateStr) => {
    const date = new Date(dateStr)
    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'sent':
        return <span className="status-badge bg-blue-100 text-blue-800">Enviado</span>
      case 'delivered':
        return <span className="status-badge status-working">Entregado</span>
      case 'received':
        return <span className="status-badge bg-purple-100 text-purple-800">Recibido</span>
      case 'failed':
        return <span className="status-badge status-disconnected">Fallido</span>
      default:
        return <span className="status-badge bg-gray-100 text-gray-800">{status}</span>
    }
  }

  if (isLoading) {
    return <div className="text-center py-8">Cargando logs...</div>
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Historial de Mensajes</h2>
      </div>

      {/* Filtros */}
      <div className="card mb-6">
        <div className="flex gap-4 items-end">
          <div>
            <label className="label">Dirección</label>
            <select
              value={filters.direction}
              onChange={(e) => setFilters({ ...filters, direction: e.target.value })}
              className="input"
            >
              <option value="">Todos</option>
              <option value="outbound">Enviados</option>
              <option value="inbound">Recibidos</option>
            </select>
          </div>
          <div>
            <label className="label">Estado</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="input"
            >
              <option value="">Todos</option>
              <option value="sent">Enviado</option>
              <option value="delivered">Entregado</option>
              <option value="received">Recibido</option>
              <option value="failed">Fallido</option>
            </select>
          </div>
          <div>
            <label className="label">Límite</label>
            <select
              value={filters.limit}
              onChange={(e) => setFilters({ ...filters, limit: parseInt(e.target.value) })}
              className="input"
            >
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabla de logs */}
      <div className="card overflow-hidden">
        {error ? (
          <div className="text-red-600 p-4">Error: {error.message}</div>
        ) : data?.logs?.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No hay mensajes en el historial.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="text-left py-3 px-4 text-sm">Fecha</th>
                  <th className="text-left py-3 px-4 text-sm">Dirección</th>
                  <th className="text-left py-3 px-4 text-sm">De / Para</th>
                  <th className="text-left py-3 px-4 text-sm">Sesión</th>
                  <th className="text-left py-3 px-4 text-sm">Mensaje</th>
                  <th className="text-left py-3 px-4 text-sm">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data?.logs?.map((log) => (
                  <tr key={log.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatDate(log.created_at)}
                    </td>
                    <td className="py-3 px-4">
                      {log.direction === 'outbound' ? (
                        <span className="text-blue-600">↗ Enviado</span>
                      ) : (
                        <span className="text-green-600">↙ Recibido</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm">
                      {log.direction === 'outbound' ? log.to_number : log.from_number}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {log.session_name}
                    </td>
                    <td className="py-3 px-4 text-sm max-w-xs truncate" title={log.message}>
                      {log.message}
                    </td>
                    <td className="py-3 px-4">
                      {getStatusBadge(log.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
