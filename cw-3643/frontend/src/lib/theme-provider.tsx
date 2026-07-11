'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'

type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Get initial theme from localStorage first, then cookie, then system
    const localTheme = localStorage.getItem('theme') as Theme
    const cookieTheme = document.cookie
      .split('; ')
      .find(row => row.startsWith('theme='))
      ?.split('=')[1] as Theme
    
    const savedTheme = localTheme || cookieTheme
    
    if (savedTheme) {
      setThemeState(savedTheme)
      // Ensure exactly one theme class is present to avoid mixed styles
      document.documentElement.classList.remove('dark', 'light')
      if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.add('light')
      }
    } else {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      const initialTheme = systemDark ? 'dark' : 'light'
      setThemeState(initialTheme)
      document.cookie = `theme=${initialTheme}; path=/; max-age=31536000`
      localStorage.setItem('theme', initialTheme)
      // Always set explicit class for initial theme
      document.documentElement.classList.remove('dark', 'light')
      if (systemDark) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.add('light')
      }
    }
  }, [])

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme)
    // Ensure exactly one theme class is present
    document.documentElement.classList.remove('dark', 'light')
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.add('light')
    }
    document.cookie = `theme=${newTheme}; path=/; max-age=31536000`
    localStorage.setItem('theme', newTheme)
  }

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light')
  }

  if (!mounted) {
    return null
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return context
}