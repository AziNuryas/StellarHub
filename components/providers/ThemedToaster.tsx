'use client'

import { Toaster } from 'sonner'
import { useTheme } from '@/app/contexts/ThemeContext'

/** Sonner's toast theme follows the app theme so toasts stay readable in light mode. */
export default function ThemedToaster() {
  const { theme } = useTheme()
  const resolved = theme === 'system'
    ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme
  return (
    <Toaster
      position="top-right"
      theme={resolved === 'light' ? 'light' : 'dark'}
      richColors
      closeButton
    />
  )
}
