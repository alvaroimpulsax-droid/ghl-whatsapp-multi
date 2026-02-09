import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { testApi } from '../services/api'
import { useAuth } from '../hooks/useAuth'

export default function Settings() {
  const { locationId } = useAuth()
  const [testPhone, setTestPhone] = useState('')
  const [testMessage, setTestMessage] = useState('Mensaje de prueba desde WhatsApp Multi')

  const { data: healthData, refetch: refetchHealth } = useQuery({
    queryKey: ['health'],
    queryFn: () => testApi.health().then(res => res.data),
    refetchInterval: 30000,
  })

  const testMutation = useMutation({
    mutationFn: () => testApi.sendMessage({ phone: testPhone, message: testMessage }),
  })

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Configuración</h2>

      {/* Estado del sistema */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Estado del Sistema</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-500">Backend</div>
            <div className={`text-lg font-semibold ${healthData?.status === 'ok' ? 'text-green-600' : 'text-red-600'}`}>
              {healthData?.status === 'ok' ? '✓ Conectado' : '✗ Desconectado'}
            </div>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-500">WAHA (WhatsApp API)</div>
            <div className={`text-lg font-semibold ${healthData?.waha?.status === 'ok' ? 'text-green-600' : 'text-red-600'}`}>
              {healthData?.waha?.status === 'ok'
                ? `✓ ${healthData.waha.sessions} sesiones`
                : '✗ Desconectado'}
            </div>
          </div>
        </div>
        <button
          onClick={() => refetchHealth()}
          className="btn btn-secondary mt-4"
        >
          Actualizar estado
        </button>
      </div>

      {/* Información de la app */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Información</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2 border-b">
            <span className="text-gray-500">Location ID</span>
            <span className="font-mono">{locationId || 'No disponible'}</span>
          </div>
          <div className="flex justify-between py-2 border-b">
            <span className="text-gray-500">Versión</span>
            <span>1.0.0</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-gray-500">WAHA Version</span>
            <span>{healthData?.waha?.version || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Enviar mensaje de prueba */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Enviar Mensaje de Prueba</h3>
        <div className="space-y-4">
          <div>
            <label className="label">Número de teléfono</label>
            <input
              type="tel"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="+34612345678"
              className="input"
            />
            <p className="text-xs text-gray-500 mt-1">
              Incluye el código de país (ej: +34 para España)
            </p>
          </div>
          <div>
            <label className="label">Mensaje</label>
            <textarea
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              rows={3}
              className="input"
            />
          </div>
          <button
            onClick={() => testMutation.mutate()}
            disabled={!testPhone || !testMessage || testMutation.isPending}
            className="btn btn-primary"
          >
            {testMutation.isPending ? 'Enviando...' : 'Enviar mensaje de prueba'}
          </button>

          {testMutation.isSuccess && (
            <div className="p-3 bg-green-50 text-green-700 rounded-lg">
              ✓ Mensaje enviado correctamente
            </div>
          )}
          {testMutation.isError && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg">
              ✗ Error: {testMutation.error?.response?.data?.error || testMutation.error.message}
            </div>
          )}
        </div>
      </div>

      {/* Configuración de Workflows */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Configuración para Workflows</h3>
        <p className="text-gray-600 mb-4">
          Usa estos datos para configurar la acción personalizada en tus workflows de GoHighLevel:
        </p>

        <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-sm overflow-x-auto">
          <pre>{`// Webhook URL
POST ${window.location.origin}/api/actions/execute

// Headers
Content-Type: application/json

// Body
{
  "actionType": "send_whatsapp_message",
  "locationId": "{{location.id}}",
  "contactId": "{{contact.id}}",
  "contact": {
    "phone": "{{contact.phone}}"
  },
  "assignedUserId": "{{contact.assigned_user_id}}",
  "message": "Tu mensaje aquí"
}`}</pre>
        </div>
      </div>

      {/* Ayuda */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Ayuda</h3>
        <div className="space-y-3 text-sm text-gray-600">
          <p>
            <strong>¿Cómo funciona?</strong><br />
            Este plugin te permite usar múltiples números de WhatsApp en tus automatizaciones.
            Cada agente puede tener su propio número asignado.
          </p>
          <p>
            <strong>Pasos para configurar:</strong>
          </p>
          <ol className="list-decimal list-inside space-y-1 ml-2">
            <li>Crea una sesión de WhatsApp y escanea el QR</li>
            <li>Crea o importa tus agentes</li>
            <li>Asigna un número de WhatsApp a cada agente</li>
            <li>Configura tus workflows para usar la acción personalizada</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
