import '../design-system/tokens/tokens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { FactoryClient } from '../runtime/factory-client'
import { HttpSseFactoryClient } from '../runtime/http-sse-factory-client'
import { LocalFactoryClient, resolveBrowserStorage } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

const rootElement = document.getElementById('root')

function resolveFactoryClient(): FactoryClient {
  if (import.meta.env['VITE_FACTORY_MODE'] === 'demo') {
    return new LocalFactoryClient({ storage: resolveBrowserStorage() })
  }
  return new HttpSseFactoryClient()
}

if (rootElement !== null) {
  const client = resolveFactoryClient()
  createRoot(rootElement).render(
    <StrictMode>
      <FactoryApp client={client} />
    </StrictMode>,
  )
}
