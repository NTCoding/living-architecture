import '../design-system/tokens/tokens.css'
import '../design-system/tokens/comment-cad-mockups.css'
import '../design-system/tokens/working-cad-mockups.css'
import '../design-system/tokens/reading-cad-mockups.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { FactoryClient } from '../runtime/factory-client'
import { HttpSseFactoryClient } from '../runtime/http-sse-factory-client'
import { LocalFactoryClient, resolveBrowserStorage } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

const rootElement = document.getElementById('root')

function resolveFactoryClient(): FactoryClient {
  if (import.meta.env['VITE_FACTORY_MODE'] === 'bff') {
    return new HttpSseFactoryClient()
  }
  return new LocalFactoryClient({ storage: resolveBrowserStorage() })
}

if (rootElement !== null) {
  const client = resolveFactoryClient()
  createRoot(rootElement).render(
    <StrictMode>
      <FactoryApp client={client} />
    </StrictMode>,
  )
}
