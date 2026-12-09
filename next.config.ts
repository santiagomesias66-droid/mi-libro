import type { NextConfig } from 'next'

/*
  serverExternalPackages: el cliente de Turso (@libsql/client) incluye un
  módulo nativo (libsql); debe quedar fuera del bundle para que Vercel
  empaquete su binario .node correctamente. No toques nada más aquí.
*/
const nextConfig: NextConfig = {
  serverExternalPackages: ['@libsql/client', 'libsql'],
}

export default nextConfig
