'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getUserRole, getUserDisplayRole } from '@/config/contracts';
import { 
  LayoutDashboard, 
  Building2, 
  Globe, 
  UserCheck,
  Shield,
  Wallet,
  Users
} from 'lucide-react';

interface RoleNavProps {
  address: string | null;
  isConnected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function RoleNav({ address, isConnected, onConnect, onDisconnect }: RoleNavProps) {
  const pathname = usePathname();
  const userRole = address ? getUserRole(address) : null;
  const displayRole = address ? getUserDisplayRole(address) : null;

  const getNavItems = () => {
    const items = [
      { href: '/public-portal', label: 'Marketplace', icon: Globe },
    ];

    // Add investor portal for all users (connected or not)
    items.push({ href: '/investor', label: 'Investor Portal', icon: Users });

    if (!userRole) {
      return items;
    }

    if (userRole === 'owner') {
      items.push({ href: '/owner', label: 'Owner Dashboard', icon: LayoutDashboard });
    }

    if (userRole === 'asset1_issuer') {
      items.push({ href: '/issuer/1', label: 'MPRE Issuer', icon: Building2 });
    }

    if (userRole === 'asset2_issuer') {
      items.push({ href: '/issuer/2', label: 'GOLD Issuer', icon: Building2 });
    }

    if (['kyc_provider', 'aml_provider', 'abl_provider'].includes(userRole)) {
      items.push({ href: '/claims-provider', label: 'Claims Provider', icon: Shield });
    }

    // Add identity for all connected users
    if (isConnected) {
      items.push({ href: '/identity', label: 'My Identity', icon: UserCheck });
    }

    return items;
  };

  const navItems = getNavItems();

  return (
    <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <Shield className="h-6 w-6" />
              <span>TREX Platform</span>
            </Link>
            
            <div className="hidden md:flex items-center gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? 'default' : 'ghost'}
                      size="sm"
                      className="gap-2"
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Button>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isConnected && address ? (
              <>
                <div className="hidden sm:flex flex-col items-end gap-1">
                  {displayRole && (
                    <Badge variant="secondary" className="text-xs">
                      {displayRole}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {address.slice(0, 12)}...{address.slice(-6)}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDisconnect}
                  className="gap-2"
                >
                  <Wallet className="h-4 w-4" />
                  Disconnect
                </Button>
              </>
            ) : (
              <Button onClick={onConnect} size="sm" className="gap-2">
                <Wallet className="h-4 w-4" />
                Connect Wallet
              </Button>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        <div className="md:hidden flex gap-2 pb-3 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <Button
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  className="gap-2 whitespace-nowrap"
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
