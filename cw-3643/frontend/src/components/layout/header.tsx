'use client'

import Link from 'next/link'
import { motion } from 'motion/react'
import { Wallet, Menu, X, LogOut, Shield, UserCheck } from 'lucide-react'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useWallet } from '@/hooks/use-wallet'
import { useRole } from '@/hooks/use-role'

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { address, isConnected, isConnecting, connectKeplr, disconnect, trexClient } = useWallet()
  const { isOwner, isIssuer, isController, isIROwner, isTIROwner, isComplianceOwner } = useRole({ trexClient, walletAddress: address })
  
  // Has admin role if they own any of the TREX contracts or have token roles
  const hasAdminRole = isOwner || isIssuer || isController || isIROwner || isTIROwner || isComplianceOwner

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ type: 'spring', stiffness: 100 }}
      className="sticky top-0 z-50 w-full border-b bg-gradient-to-r from-background via-background to-primary/5 backdrop-blur supports-[backdrop-filter]:bg-background/60 overflow-x-hidden"
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 max-w-screen-2xl mx-auto">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            className="flex items-center space-x-3"
          >
            <div className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
              RWA Platform
            </span>
          </motion.div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-4 xl:space-x-6">
            <NavLink href="/" data-tour="nav-dashboard">Dashboard</NavLink>
            <NavLink href="/public-portal" data-tour="nav-public">Marketplace</NavLink>
            <NavLink href="/issuance" data-tour="nav-issuance">Issuance</NavLink>
            <NavLink href="/compliance" data-tour="nav-compliance">Compliance</NavLink>
            <NavLink href="/assets" data-tour="nav-assets">Assets</NavLink>
            <NavLink href="/identity">Identity</NavLink>
            {hasAdminRole && (
              <>
                <NavLink href="/kyc-provider">KYC Provider</NavLink>
                <NavLink href="/admin/identities" data-tour="nav-admin">
                  <span className="flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5" />
                    Admin
                  </span>
                </NavLink>
              </>
            )}
          </nav>

          {/* Actions */}
          <div className="flex items-center space-x-2 md:space-x-4 flex-shrink-0">
            <ThemeToggle />
            
            {!isConnected ? (
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  onClick={connectKeplr} 
                  disabled={isConnecting}
                  className="gap-2"
                  data-tour="wallet"
                >
                  <Wallet className="h-4 w-4" />
                  {isConnecting ? 'Connecting...' : 'Connect Wallet'}
                </Button>
              </motion.div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="hidden lg:block text-sm">
                  <div className="font-mono text-xs text-muted-foreground truncate max-w-[120px]">
                    {address?.slice(0, 8)}...{address?.slice(-4)}
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={disconnect}
                  className="gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">Disconnect</span>
                </Button>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 rounded-md hover:bg-accent"
            >
              {isMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <motion.div
          initial={false}
          animate={{ height: isMenuOpen ? 'auto' : 0, opacity: isMenuOpen ? 1 : 0 }}
          className="md:hidden overflow-hidden"
        >
          <div className="py-4 space-y-3">
            <MobileNavLink href="/">Dashboard</MobileNavLink>
            <MobileNavLink href="/issuance">Issuance</MobileNavLink>
            <MobileNavLink href="/compliance">Compliance</MobileNavLink>
            <MobileNavLink href="/assets">Assets</MobileNavLink>
            <MobileNavLink href="/manage">Manage</MobileNavLink>
            <MobileNavLink href="/identity">Identity</MobileNavLink>
            <MobileNavLink href="/kyc-provider">KYC Provider</MobileNavLink>
            {hasAdminRole && (
              <MobileNavLink href="/admin/identities">Admin Panel</MobileNavLink>
            )}
          </div>
        </motion.div>
      </div>
    </motion.header>
  )
}

function NavLink({ href, children, 'data-tour': dataTour }: { href: string; children: React.ReactNode; 'data-tour'?: string }) {
  return (
    <Link href={href} data-tour={dataTour}>
      <motion.span
        className="text-sm font-medium transition-colors hover:text-primary relative inline-block cursor-pointer"
        whileHover={{ y: -2 }}
      >
        {children}
        <motion.span
          className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary"
          whileHover={{ width: '100%' }}
          transition={{ duration: 0.2 }}
        />
      </motion.span>
    </Link>
  )
}

function MobileNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href}>
      <motion.span
        className="block px-3 py-2 rounded-md text-base font-medium hover:bg-accent cursor-pointer"
        whileTap={{ scale: 0.98 }}
      >
        {children}
      </motion.span>
    </Link>
  )
}