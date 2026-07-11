'use client';

import { useEffect, useState } from 'react';
import { ContractClient } from '@/lib/contract-client';
import { DEPLOYED_CONTRACTS, CLAIM_TOPICS } from '@/config/contracts';
import { useWallet } from '@/hooks/use-wallet';
import { RoleNav } from '@/components/layout/role-nav';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { AllTokensResponse, LinkedRegistriesResponse } from '@/types/contracts';

export default function PublicPage() {
  const { address, isConnected, connectKeplr, disconnect } = useWallet();
  const [client, setClient] = useState<ContractClient | null>(null);
  const [allTokens, setAllTokens] = useState<AllTokensResponse | null>(null);
  const [linkedRegistries, setLinkedRegistries] = useState<LinkedRegistriesResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadClient();
  }, []);

  useEffect(() => {
    if (client) {
      loadData();
    }
  }, [client]);

  const loadClient = async () => {
    try {
      const newClient = await ContractClient.connectReadOnly();
      setClient(newClient);
    } catch (error) {
      toast.error('Failed to connect to blockchain');
      console.error(error);
    }
  };

  const loadData = async () => {
    if (!client) return;
    setLoading(true);
    try {
      const [tokens, registries] = await Promise.all([
        client.allTokens(),
        client.linkedRegistries(),
      ]);
      setAllTokens(tokens);
      setLinkedRegistries(registries);
    } catch (error) {
      toast.error('Failed to load platform data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <RoleNav
        address={address}
        isConnected={isConnected}
        onConnect={connectKeplr}
        onDisconnect={disconnect}
      />
      <div className="flex-1 container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Public Asset Registry</h1>
          <p className="text-muted-foreground">
            View all deployed assets and platform information. No wallet connection required.
          </p>
        </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Platform Infrastructure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              <div>
                <span className="font-semibold">Factory</span>
                <p className="text-xs break-all mt-1">{DEPLOYED_CONTRACTS.FACTORY.address}</p>
              </div>
              <div>
                <span className="font-semibold">Identity Registry Storage (IRS)</span>
                <p className="text-xs break-all mt-1">{DEPLOYED_CONTRACTS.IRS.address}</p>
                {linkedRegistries && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {linkedRegistries.registries.length} linked registries
                  </p>
                )}
              </div>
              <div>
                <span className="font-semibold">Network</span>
                <p className="text-xs mt-1">ZigChain Testnet (zig-test-2)</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Claim Topics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(CLAIM_TOPICS).map(([topicId, topic]) => (
                <div key={topicId} className="p-2 border rounded">
                  <Badge variant="outline" className="mb-1">
                    Topic {topicId}
                  </Badge>
                  <p className="text-sm font-semibold">{topic.name}</p>
                  <p className="text-xs text-muted-foreground">{topic.description}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Deployed Assets</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading assets...</p>
            ) : allTokens && allTokens.tokens.length > 0 ? (
              <div className="space-y-6">
                {allTokens.tokens.map((token) => (
                  <div key={token.asset_id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-xl font-semibold">{token.name}</h3>
                        <p className="text-muted-foreground">{token.symbol}</p>
                      </div>
                      <Badge>Asset ID: {token.asset_id}</Badge>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="font-semibold block mb-1">Token Contract</span>
                        <p className="break-all bg-muted p-2 rounded">{token.contract_address}</p>
                      </div>
                      <div>
                        <span className="font-semibold block mb-1">Identity Registry</span>
                        <p className="break-all bg-muted p-2 rounded">{token.identity_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold block mb-1">Trusted Issuers Registry</span>
                        <p className="break-all bg-muted p-2 rounded">{token.trusted_issuers_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold block mb-1">Claim Topics Registry</span>
                        <p className="break-all bg-muted p-2 rounded">{token.claim_topics_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold block mb-1">Compliance Contract</span>
                        <p className="break-all bg-muted p-2 rounded">{token.compliance}</p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <div>
                          <Badge variant="secondary">Decimals: {token.decimals}</Badge>
                        </div>
                        <div>
                          <Badge variant="secondary">Ref ID: {token.reference_id}</Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No assets deployed yet</p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              <div>
                <h4 className="font-semibold mb-1">Identity Registry Storage (IRS)</h4>
                <p className="text-muted-foreground">
                  Register your identity once in the IRS. Your verified identity is then recognized across all assets
                  without needing to re-register for each token.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1">Claim Topics</h4>
                <p className="text-muted-foreground">
                  Each asset requires specific claim topics (KYC, AML, ABL). Trusted issuers add these claims to your
                  OnChainID. Once you have the required claims, you can trade the asset.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1">Compliance</h4>
                <p className="text-muted-foreground">
                  All transfers are checked against compliance rules including identity verification, claim validation,
                  country restrictions, and transfer limits.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
    </div>
  );
}
