'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@/hooks/use-wallet';
import { RoleNav } from '@/components/layout/role-nav';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getUserRole, getUserDisplayRole } from '@/config/contracts';
import { ContractClient } from '@/lib/contract-client';
import type { TokenInfoResponse } from '@/types/contracts';
import { 
  LayoutDashboard, 
  Building2, 
  Globe, 
  Shield, 
  ArrowRight,
  Wallet,
  CheckCircle2,
  Users
} from 'lucide-react';

export default function HomePage() {
  const { address, isConnected, connectKeplr, disconnect } = useWallet();
  const router = useRouter();
  const [ownedTokens, setOwnedTokens] = useState<TokenInfoResponse[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(false);
  
  const staticRole = address ? getUserRole(address) : null;
  const displayRole = address ? getUserDisplayRole(address) : null;
  
  // Dynamic role: check if user is an issuer for any token
  const isDynamicIssuer = ownedTokens.length > 0;
  const userRole = staticRole || (isDynamicIssuer ? 'dynamic_issuer' : null);

  useEffect(() => {
    const loadOwnedTokens = async () => {
      if (!address || !isConnected) {
        setOwnedTokens([]);
        return;
      }
      
      setLoadingTokens(true);
      try {
        const client = await ContractClient.connectReadOnly();
        const allTokensResponse = await client.allTokens();
        
        // Filter tokens where connected wallet is the legal owner
        const owned = allTokensResponse.tokens.filter(
          (token) => token.legal_owner.toLowerCase() === address.toLowerCase()
        );
        
        setOwnedTokens(owned);
      } catch (error) {
        console.error('Failed to load owned tokens:', error);
        setOwnedTokens([]);
      } finally {
        setLoadingTokens(false);
      }
    };
    
    loadOwnedTokens();
  }, [address, isConnected]);

  const getRoleDashboard = () => {
    if (!userRole) {
      return {
        title: 'Welcome to TREX Platform',
        description: 'Connect your wallet to access role-specific features',
        actions: [
          {
            title: 'Investor Portal',
            description: 'Apply for asset tokens and manage your applications',
            href: '/investor',
            icon: Users,
            variant: 'default' as const,
          },
          {
            title: 'Public Registry',
            description: 'View all deployed assets and platform information',
            href: '/public',
            icon: Globe,
            variant: 'outline' as const,
          },
          {
            title: 'Identity Management',
            description: 'Manage your OnChainID and claims',
            href: '/identity',
            icon: Shield,
            variant: 'outline' as const,
          },
        ],
      };
    }

    if (userRole === 'owner') {
      return {
        title: 'Platform Owner Dashboard',
        description: 'Manage the TREX platform, factory, and IRS',
        actions: [
          {
            title: 'Owner Dashboard',
            description: 'Manage factory, IRS, and view all deployed assets',
            href: '/owner',
            icon: LayoutDashboard,
            variant: 'default' as const,
          },
          {
            title: 'Investor Portal',
            description: 'Apply for asset tokens',
            href: '/investor',
            icon: Users,
            variant: 'outline' as const,
          },
          {
            title: 'Public Registry',
            description: 'View public asset information',
            href: '/public',
            icon: Globe,
            variant: 'outline' as const,
          },
        ],
      };
    }

    if (userRole === 'asset1_issuer') {
      return {
        title: 'Asset 1 Issuer Dashboard',
        description: 'Manage MPRE Real Estate tokens',
        actions: [
          {
            title: 'MPRE Issuer Dashboard',
            description: 'Mint, burn, and manage MPRE tokens',
            href: '/issuer/1',
            icon: Building2,
            variant: 'default' as const,
          },
          {
            title: 'Investor Portal',
            description: 'Apply for asset tokens',
            href: '/investor',
            icon: Users,
            variant: 'outline' as const,
          },
          {
            title: 'Public Registry',
            description: 'View asset information',
            href: '/public',
            icon: Globe,
            variant: 'outline' as const,
          },
        ],
      };
    }

    if (userRole === 'asset2_issuer') {
      return {
        title: 'Asset 2 Issuer Dashboard',
        description: 'Manage GOLD Commodity tokens',
        actions: [
          {
            title: 'GOLD Issuer Dashboard',
            description: 'Mint, burn, and manage GOLD tokens',
            href: '/issuer/2',
            icon: Building2,
            variant: 'default' as const,
          },
          {
            title: 'Investor Portal',
            description: 'Apply for asset tokens',
            href: '/investor',
            icon: Users,
            variant: 'outline' as const,
          },
          {
            title: 'Public Registry',
            description: 'View asset information',
            href: '/public',
            icon: Globe,
            variant: 'outline' as const,
          },
        ],
      };
    }

    // Dynamic issuer role (for newly created tokens)
    if (userRole === 'dynamic_issuer') {
      const issuerActions: any[] = ownedTokens.map((token) => ({
        title: `${token.symbol} Dashboard`,
        description: `Manage ${token.name} (Asset ID: ${token.asset_id})`,
        href: `/issuer/${token.asset_id}`,
        icon: Building2,
        variant: 'default' as const,
      }));
      
      issuerActions.push({
        title: 'Investor Portal',
        description: 'Apply for asset tokens',
        href: '/investor',
        icon: Users,
        variant: 'outline' as const,
      });
      
      issuerActions.push({
        title: 'Public Registry',
        description: 'View asset information',
        href: '/public',
        icon: Globe,
        variant: 'outline' as const,
      });
      
      return {
        title: 'Asset Issuer Dashboard',
        description: `Manage your ${ownedTokens.length} token${ownedTokens.length > 1 ? 's' : ''}`,
        actions: issuerActions,
      };
    }

    if (['kyc_provider', 'aml_provider', 'abl_provider'].includes(userRole)) {
      const topicName = userRole === 'kyc_provider' ? 'KYC' : userRole === 'aml_provider' ? 'AML' : 'ABL';
      return {
        title: `${topicName} Provider Dashboard`,
        description: `Issue and manage ${topicName} claims`,
        actions: [
          {
            title: 'Claim Provider',
            description: 'Review applications and issue claims',
            href: '/claims-provider',
            icon: Shield,
            variant: 'default' as const,
          },
          {
            title: 'Investor Portal',
            description: 'Apply for asset tokens',
            href: '/investor',
            icon: Users,
            variant: 'outline' as const,
          },
          {
            title: 'Identity Management',
            description: 'Manage identities and claims',
            href: '/identity',
            icon: Shield,
            variant: 'outline' as const,
          },
          {
            title: 'Public Registry',
            description: 'View asset information',
            href: '/public',
            icon: Globe,
            variant: 'outline' as const,
          },
        ],
      };
    }

    return {
      title: 'Welcome',
      description: 'Explore the TREX platform',
      actions: [
        {
          title: 'Investor Portal',
          description: 'Apply for asset tokens and manage applications',
          href: '/investor',
          icon: Users,
          variant: 'default' as const,
        },
        {
          title: 'Public Registry',
          description: 'View all deployed assets',
          href: '/public',
          icon: Globe,
          variant: 'outline' as const,
        },
      ],
    };
  };

  const dashboard = getRoleDashboard();

  return (
    <div className="min-h-screen flex flex-col">
      <RoleNav
        address={address}
        isConnected={isConnected}
        onConnect={connectKeplr}
        onDisconnect={disconnect}
      />

      <main className="flex-1 container mx-auto py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 text-center">
            <h1 className="text-4xl font-bold mb-3">{dashboard.title}</h1>
            <p className="text-xl text-muted-foreground">{dashboard.description}</p>
          </div>

          {isConnected && address && (
            <Card className="mb-8 border-primary/20 bg-primary/5">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="h-6 w-6 text-primary mt-1" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-semibold">Wallet Connected</span>
                      {displayRole && (
                        <Badge variant="secondary">{displayRole}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground break-all">
                      {address}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {!isConnected && (
            <Card className="mb-8 border-orange-500/20 bg-orange-500/5">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Wallet className="h-6 w-6 text-orange-500 mt-1" />
                  <div className="flex-1">
                    <p className="font-semibold mb-2">Connect Your Wallet</p>
                    <p className="text-sm text-muted-foreground mb-4">
                      Connect your wallet to access role-specific features and manage your assets.
                    </p>
                    <Button onClick={connectKeplr} className="gap-2">
                      <Wallet className="h-4 w-4" />
                      Connect Keplr Wallet
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {dashboard.actions.map((action) => {
              const Icon = action.icon;
              return (
                <Card
                  key={action.href}
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={() => router.push(action.href)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <Icon className="h-8 w-8 text-primary" />
                      <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <CardTitle className="mt-4">{action.title}</CardTitle>
                    <CardDescription>{action.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button variant={action.variant} className="w-full">
                      Go to {action.title}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3 text-center">
            <div>
              <div className="text-3xl font-bold text-primary mb-2">8</div>
              <p className="text-sm text-muted-foreground">Smart Contracts</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary mb-2">2</div>
              <p className="text-sm text-muted-foreground">Deployed Assets</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary mb-2">3</div>
              <p className="text-sm text-muted-foreground">Claim Topics</p>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t py-6 bg-muted/50">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          <p>TREX Platform - ZigChain Testnet (zig-test-2)</p>
          <p className="mt-1">ERC-3643 Compliant Security Token Framework</p>
        </div>
      </footer>
    </div>
  );
}
