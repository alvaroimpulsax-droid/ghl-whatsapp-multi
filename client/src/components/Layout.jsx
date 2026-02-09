import { NavLink } from 'react-router-dom'

const navigation = [
  { name: 'Sesiones WhatsApp', href: '/sessions', icon: '📱' },
  { name: 'Agentes', href: '/agents', icon: '👥' },
  { name: 'Logs', href: '/logs', icon: '📋' },
  { name: 'Configuración', href: '/settings', icon: '⚙️' },
]

export default function Layout({ children, isEmbedded }) {
  return (
    <div className={`min-h-screen ${isEmbedded ? 'bg-transparent' : 'bg-gray-100'}`}>
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">💬</span>
              <h1 className="text-xl font-bold text-gray-900">
                WhatsApp Multi-Number
              </h1>
            </div>
            <span className="text-sm text-gray-500">
              Plugin para GoHighLevel
            </span>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex space-x-8">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-4 text-sm font-medium border-b-2 transition-colors ${
                    isActive
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`
                }
              >
                <span>{item.icon}</span>
                {item.name}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  )
}
