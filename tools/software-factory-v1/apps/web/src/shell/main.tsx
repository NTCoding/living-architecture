import '../design-system/tokens/tokens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LocalFactoryClient, resolveBrowserStorage } from '../runtime/local-factory-client'
import { FactoryApp } from './app'

const rootElement = document.getElementById('root')

if (rootElement !== null) {
  const client = new LocalFactoryClient({
    storage: resolveBrowserStorage(),
  })
  createRoot(rootElement).render(
    <StrictMode>
      <FactoryApp client={client} />
    </StrictMode>,
  )
}
