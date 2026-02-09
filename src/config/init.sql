-- Inicializacion de la base de datos para GHL WhatsApp Multi

-- Instalaciones de la app (OAuth tokens por location)
CREATE TABLE IF NOT EXISTS ghl_installations (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(100) UNIQUE NOT NULL,
    company_id VARCHAR(100),
    user_id VARCHAR(100),
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Sesiones de WhatsApp conectadas (por location)
CREATE TABLE IF NOT EXISTS whatsapp_sessions (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(100) NOT NULL,
    session_name VARCHAR(50) NOT NULL,
    phone_number VARCHAR(20),
    status VARCHAR(20) DEFAULT 'disconnected',
    engine VARCHAR(20) DEFAULT 'WEBJS',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(location_id, session_name)
);

-- Agentes de GHL (por location)
CREATE TABLE IF NOT EXISTS agents (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(100) NOT NULL,
    ghl_user_id VARCHAR(100) NOT NULL,
    name VARCHAR(100),
    email VARCHAR(100),
    whatsapp_session_id INTEGER REFERENCES whatsapp_sessions(id) ON DELETE SET NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(location_id, ghl_user_id)
);

-- Equipos (opcional para asignacion por equipo)
CREATE TABLE IF NOT EXISTS teams (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(100) NOT NULL,
    ghl_team_id VARCHAR(100),
    name VARCHAR(100),
    whatsapp_session_id INTEGER REFERENCES whatsapp_sessions(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(location_id, ghl_team_id)
);

-- Log de mensajes
CREATE TABLE IF NOT EXISTS message_logs (
    id SERIAL PRIMARY KEY,
    location_id VARCHAR(100) NOT NULL,
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    session_name VARCHAR(50) NOT NULL,
    from_number VARCHAR(20),
    to_number VARCHAR(20),
    message TEXT,
    message_id VARCHAR(255),
    ghl_contact_id VARCHAR(100),
    ghl_user_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'pending',
    error_message TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indices para mejorar rendimiento
CREATE INDEX IF NOT EXISTS idx_installations_location ON ghl_installations(location_id);
CREATE INDEX IF NOT EXISTS idx_sessions_location ON whatsapp_sessions(location_id);
CREATE INDEX IF NOT EXISTS idx_agents_location ON agents(location_id);
CREATE INDEX IF NOT EXISTS idx_agents_ghl_user_id ON agents(ghl_user_id);
CREATE INDEX IF NOT EXISTS idx_agents_session ON agents(whatsapp_session_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_location ON message_logs(location_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_session ON message_logs(session_name);
CREATE INDEX IF NOT EXISTS idx_message_logs_contact ON message_logs(ghl_contact_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_created ON message_logs(created_at DESC);
