# GHL WhatsApp Multi-Number Plugin

Plugin para usar multiples numeros de WhatsApp en GoHighLevel, asignando un numero diferente a cada agente o equipo.

## Requisitos

- Docker y Docker Compose
- Node.js 18+ (para desarrollo local)
- Cuenta de GoHighLevel con acceso a API
- WAHA Plus (para multi-sesion)

## Instalacion Rapida

### 1. Clonar y configurar

```bash
cd ghl-whatsapp-multi
cp .env.example .env
```

### 2. Editar .env con tus credenciales

```env
GHL_API_KEY=tu_api_key_de_gohighlevel
GHL_LOCATION_ID=tu_location_id
WEBHOOK_SECRET=un_secret_seguro_para_validar_webhooks
WAHA_PASSWORD=password_para_dashboard_waha
```

### 3. Iniciar con Docker

```bash
docker-compose up -d
```

### 4. Verificar que funciona

```bash
curl http://localhost:4000/health
```

## Configuracion

### Conectar un numero de WhatsApp

1. Crear sesion:
```bash
curl -X POST http://localhost:4000/sessions \
  -H "Content-Type: application/json" \
  -d '{"name": "agente-juan"}'
```

2. Obtener QR code:
```bash
curl http://localhost:4000/sessions/agente-juan/qr
```

3. Escanear con WhatsApp

### Crear agente y asignar numero

```bash
# Crear agente
curl -X POST http://localhost:4000/agents \
  -H "Content-Type: application/json" \
  -d '{
    "ghlUserId": "ID_DEL_USUARIO_EN_GHL",
    "name": "Juan Perez",
    "email": "juan@empresa.com"
  }'

# Asignar sesion al agente
curl -X POST http://localhost:4000/agents/1/assign \
  -H "Content-Type: application/json" \
  -d '{"sessionName": "agente-juan"}'
```

## Integracion con GoHighLevel

### Configurar Workflow

1. En GHL, crea un nuevo Workflow
2. Agrega un trigger (ej: "Contact Created", "Appointment Booked")
3. Agrega la accion "Custom Webhook"
4. Configura:
   - URL: `https://tu-servidor.com/webhook/ghl`
   - Metodo: POST
   - Headers: `X-Webhook-Secret: tu_webhook_secret`
   - Body:

```json
{
  "action": "send_whatsapp",
  "contact": {
    "id": "{{contact.id}}",
    "phone": "{{contact.phone}}",
    "name": "{{contact.name}}"
  },
  "assigned_user": {
    "id": "{{contact.assigned_user_id}}",
    "email": "{{contact.assigned_user_email}}"
  },
  "message": {
    "text": "Hola {{contact.first_name}}, soy tu asesor asignado. ¿En que puedo ayudarte?"
  }
}
```

## Endpoints API

| Metodo | Ruta | Descripcion |
|--------|------|-------------|
| GET | /health | Estado del sistema |
| POST | /webhook/ghl | Recibe webhooks de GHL |
| POST | /webhook/waha | Recibe mensajes de WhatsApp |
| GET | /sessions | Lista sesiones de WhatsApp |
| POST | /sessions | Crea nueva sesion |
| GET | /sessions/:name/qr | Obtiene QR para conectar |
| POST | /sessions/:name/start | Inicia sesion |
| POST | /sessions/:name/stop | Detiene sesion |
| DELETE | /sessions/:name | Elimina sesion |
| GET | /agents | Lista agentes |
| POST | /agents | Crea agente |
| POST | /agents/:id/assign | Asigna numero a agente |
| GET | /logs | Ver mensajes enviados/recibidos |

## Logica de Routing

Cuando llega un mensaje para enviar:

1. Busca el agente asignado al contacto en GHL
2. Si el agente tiene numero asignado -> usa ese numero
3. Si no -> busca agente por defecto
4. Si no hay -> usa sesion "default"
5. Si nada funciona -> error

## Dashboard WAHA

Accede al dashboard de WAHA para ver estado de sesiones:

- URL: http://localhost:3000/dashboard
- Usuario: admin
- Password: (el que configuraste en WAHA_PASSWORD)

## Desarrollo Local

```bash
# Instalar dependencias
npm install

# Iniciar solo WAHA y PostgreSQL
docker-compose up -d waha postgres

# Ejecutar backend en modo desarrollo
npm run dev
```

## Troubleshooting

### "No hay sesiones activas"
- Verifica que la sesion este conectada: `GET /sessions`
- Escanea el QR si el status es "SCAN_QR"

### "Agente no encontrado"
- Verifica que el `ghl_user_id` coincida con el ID del usuario en GHL
- Puedes obtener IDs de usuarios desde la API de GHL

### Mensajes no llegan
- Revisa los logs: `docker-compose logs -f backend`
- Verifica que el numero tenga WhatsApp activo
- Revisa el formato del numero (debe incluir codigo de pais)

## Consideraciones Importantes

- WAHA no es la API oficial de WhatsApp
- WhatsApp puede banear numeros si detecta automatizacion excesiva
- Usa WhatsApp Business y evita spam
- Limita la cantidad de mensajes por hora

## Licencia

MIT
