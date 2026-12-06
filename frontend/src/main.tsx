import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { AuthGate } from './components/auth/AuthGate.tsx'
import { GlobalSearchProvider } from './components/search/GlobalSearchProvider.tsx'
import { AddArticlesProvider } from './components/Spaces/add/AddArticlesProvider.tsx'
import './index.css'
import App from './App.tsx'
import { installMotionCss } from './design/motion'
import { demoOn, installDemo } from './dev/demo/install'

const queryClient = new QueryClient()
installMotionCss()
const demo = import.meta.env.DEV && demoOn()
if (demo) installDemo()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <AuthGate>
            <AddArticlesProvider>
              <GlobalSearchProvider>
                <App />
              </GlobalSearchProvider>
            </AddArticlesProvider>
          </AuthGate>
        </MotionConfig>
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>
)
