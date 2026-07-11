'use client'

import { Header } from '@/components/layout/header'
import { Sidebar } from '@/components/layout/siderbar'
import { Footer } from '@/components/layout/footer'
import { Toaster } from 'sonner'
import { TourProvider, useTour } from '@/contexts/tour-context'

interface RootLayoutWrapperProps {
  children: React.ReactNode
}

function LayoutContent({ children }: RootLayoutWrapperProps) {
  const { startTour } = useTour();

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-background via-background to-primary/5">
      <Header />
      <div className="flex w-full overflow-x-hidden">
        <Sidebar onStartTour={startTour} />
        <main className="flex-1 w-full min-w-0 p-4 md:p-6 lg:p-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
      <Footer />
      <Toaster 
        position="top-right"
        theme="system"
        richColors
        closeButton
      />
    </div>
  );
}

export function RootLayoutWrapper({ children }: RootLayoutWrapperProps) {
  return (
    <TourProvider>
      <LayoutContent>{children}</LayoutContent>
    </TourProvider>
  )
}
