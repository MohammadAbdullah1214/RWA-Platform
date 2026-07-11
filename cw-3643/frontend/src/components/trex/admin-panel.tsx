/**
 * Admin Panel Component
 * Admin functions: mint, freeze, pause, manage issuers
 */

'use client';

import { useState, useEffect } from 'react';
import { Shield, Coins, Snowflake, PauseCircle, PlayCircle, Users, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useWallet } from '@/hooks/use-wallet';
import { parseTokenAmount } from '@/hooks/use-assets';
import { toast } from 'sonner';

interface AdminPanelProps {
  tokenContract?: string;  // NEW: Specific token contract to manage
  tokenSymbol?: string;
  tokenDecimals?: number;
  isPaused?: boolean;
  onUpdate?: () => void;
}

export function AdminPanel({
  tokenContract,  // NEW
  tokenSymbol = 'TREX',
  tokenDecimals = 6,
  isPaused = false,
  onUpdate,
}: AdminPanelProps) {
  const { address } = useWallet();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Admin Panel
        </CardTitle>
        <CardDescription>
          Token management and compliance administration (owner only)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* No Token Selected Warning */}
        {!tokenContract && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Please select a token from the dropdown above to enable admin operations
            </AlertDescription>
          </Alert>
        )}

        {tokenContract && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Admin operations are restricted by the smart contract. If you're not the token owner, transactions will fail.
              <br />
              <span className="text-muted-foreground mt-1 block">
                Connected wallet: {address?.slice(0, 20)}...
              </span>
            </AlertDescription>
          </Alert>
        )}
        
        <Tabs defaultValue="mint" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="mint" disabled={!tokenContract}>Mint</TabsTrigger>
            <TabsTrigger value="freeze" disabled={!tokenContract}>Freeze</TabsTrigger>
            <TabsTrigger value="pause" disabled={!tokenContract}>Pause</TabsTrigger>
            <TabsTrigger value="agents" disabled={!tokenContract}>Agents</TabsTrigger>
            <TabsTrigger value="issuers" disabled={!tokenContract}>Issuers</TabsTrigger>
          </TabsList>

          <TabsContent value="mint" className="space-y-4 mt-4">
            <MintTokensTab
              tokenContract={tokenContract}
              tokenSymbol={tokenSymbol}
              tokenDecimals={tokenDecimals}
              onSuccess={onUpdate}
            />
          </TabsContent>

          <TabsContent value="freeze" className="space-y-4 mt-4">
            <FreezeAddressTab 
              tokenContract={tokenContract}
              onSuccess={onUpdate} 
            />
          </TabsContent>

          <TabsContent value="pause" className="space-y-4 mt-4">
            <PauseTokenTab 
              tokenContract={tokenContract}
              isPaused={isPaused} 
              onSuccess={onUpdate} 
            />
          </TabsContent>

          <TabsContent value="agents" className="space-y-4 mt-4">
            <ManageAgentsTab 
              tokenContract={tokenContract}
              onSuccess={onUpdate} 
            />
          </TabsContent>

          <TabsContent value="issuers" className="space-y-4 mt-4">
            <ManageIssuersTab 
              tokenContract={tokenContract}
              onSuccess={onUpdate} 
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

/**
 * Mint Tokens Tab
 */
function MintTokensTab({
  tokenContract,
  tokenSymbol,
  tokenDecimals,
  onSuccess,
}: {
  tokenContract?: string;
  tokenSymbol: string;
  tokenDecimals: number;
  onSuccess?: () => void;
}) {
  const { trexClient } = useWallet();
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [isMinting, setIsMinting] = useState(false);

  const handleMint = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (!recipient || !amount) {
      toast.error('Please enter recipient and amount');
      return;
    }

    setIsMinting(true);

    try {
      const microAmount = parseTokenAmount(amount, tokenDecimals);
      const txHash = await trexClient.mint(recipient, microAmount, tokenContract);

      toast.success(
        <div>
          <p className="font-semibold">Tokens minted!</p>
          <p className="text-xs mt-1">{amount} {tokenSymbol} → {recipient.slice(0, 10)}...</p>
        </div>
      );

      setRecipient('');
      setAmount('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Mint failed:', error);
      toast.error(error.message || 'Failed to mint tokens');
    } finally {
      setIsMinting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Warning Banner */}
      <Alert variant="default" className="border-blue-500/50 bg-blue-50 dark:bg-blue-950/20">
        <AlertCircle className="h-4 w-4 text-blue-600" />
        <AlertTitle className="text-blue-900 dark:text-blue-100">Generic Token Minting</AlertTitle>
        <AlertDescription className="text-blue-800 dark:text-blue-200 text-sm">
          <p className="mb-2">This mints generic RWASEC tokens <strong>NOT tied to any specific asset</strong>.</p>
          <p className="text-xs">
            To issue tokens FOR a specific asset (which updates the asset's tokenization stats), 
            go to <strong>Assets → [Select Asset] → Issue More Tokens</strong>.
          </p>
        </AlertDescription>
      </Alert>

      <div className="space-y-2">
        <Label htmlFor="mint-recipient">Recipient Address</Label>
        <Input
          id="mint-recipient"
          placeholder="zig1..."
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          disabled={isMinting}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="mint-amount">Amount</Label>
        <Input
          id="mint-amount"
          type="number"
          placeholder="1000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={isMinting}
        />
      </div>
      <Button
        className="w-full"
        onClick={handleMint}
        disabled={isMinting || !recipient || !amount}
      >
        {isMinting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Minting...
          </>
        ) : (
          <>
            <Coins className="mr-2 h-4 w-4" />
            Mint Tokens
          </>
        )}
      </Button>
      <p className="text-xs text-muted-foreground">
        ⚠️ Recipient must have a verified identity to receive tokens
      </p>
    </div>
  );
}

/**
 * Freeze Address Tab
 */
function FreezeAddressTab({ 
  tokenContract,
  onSuccess 
}: { 
  tokenContract?: string;
  onSuccess?: () => void;
}) {
  const { trexClient } = useWallet();
  const [address, setAddress] = useState('');
  const [isFreezing, setIsFreezing] = useState(false);
  const [isUnfreezing, setIsUnfreezing] = useState(false);
  const [isFrozen, setIsFrozen] = useState<boolean | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Check freeze status when address changes
  useEffect(() => {
    const checkFreezeStatus = async () => {
      if (!trexClient || !address || !address.startsWith('zig1') || address.length < 40) {
        setIsFrozen(null);
        return;
      }

      setCheckingStatus(true);
      try {
        const frozen = await trexClient.isFrozen(address);
        setIsFrozen(frozen);
      } catch (error) {
        console.error('Failed to check freeze status:', error);
        setIsFrozen(null);
      } finally {
        setCheckingStatus(false);
      }
    };

    // Debounce the check
    const timer = setTimeout(checkFreezeStatus, 500);
    return () => clearTimeout(timer);
  }, [address, trexClient]);

  const handleFreeze = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    if (!address) {
      toast.error('Please enter an address');
      return;
    }

    setIsFreezing(true);

    try {
      const txHash = await trexClient.freezeAddress(address);

      toast.success(
        <div>
          <p className="font-semibold">Address frozen!</p>
          <p className="text-xs mt-1">{address.slice(0, 16)}...</p>
        </div>
      );

      setIsFrozen(true);
      setAddress('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Freeze failed:', error);
      toast.error(error.message || 'Failed to freeze address');
    } finally {
      setIsFreezing(false);
    }
  };

  const handleUnfreeze = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    if (!address) {
      toast.error('Please enter an address');
      return;
    }

    setIsUnfreezing(true);

    try {
      const txHash = await trexClient.unfreezeAddress(address);

      toast.success(
        <div>
          <p className="font-semibold">Address unfrozen!</p>
          <p className="text-xs mt-1">{address.slice(0, 16)}...</p>
        </div>
      );

      setIsFrozen(false);
      setAddress('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Unfreeze failed:', error);
      toast.error(error.message || 'Failed to unfreeze address');
    } finally {
      setIsUnfreezing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="freeze-address">Address to Freeze/Unfreeze</Label>
        <Input
          id="freeze-address"
          placeholder="zig1..."
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          disabled={isFreezing || isUnfreezing}
        />
        
        {/* Freeze Status Indicator */}
        {address && address.startsWith('zig1') && address.length >= 40 && (
          <div className="flex items-center gap-2 text-sm">
            {checkingStatus ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                <span className="text-muted-foreground">Checking status...</span>
              </>
            ) : isFrozen !== null ? (
              <>
                {isFrozen ? (
                  <>
                    <Badge variant="destructive" className="flex items-center gap-1">
                      <Snowflake className="h-3 w-3" />
                      Frozen
                    </Badge>
                    <span className="text-muted-foreground">This address cannot transfer tokens</span>
                  </>
                ) : (
                  <>
                    <Badge variant="default" className="flex items-center gap-1 bg-green-600">
                      <PlayCircle className="h-3 w-3" />
                      Active
                    </Badge>
                    <span className="text-muted-foreground">This address can transfer tokens</span>
                  </>
                )}
              </>
            ) : null}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          variant="destructive"
          className="flex-1"
          onClick={handleFreeze}
          disabled={isFreezing || isUnfreezing || !address}
        >
          {isFreezing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Freezing...
            </>
          ) : (
            <>
              <Snowflake className="mr-2 h-4 w-4" />
              Freeze
            </>
          )}
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          onClick={handleUnfreeze}
          disabled={isFreezing || isUnfreezing || !address}
        >
          {isUnfreezing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Unfreezing...
            </>
          ) : (
            <>
              <PlayCircle className="mr-2 h-4 w-4" />
              Unfreeze
            </>
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        ⚠️ Frozen addresses cannot send or receive tokens
      </p>
    </div>
  );
}

/**
 * Pause Token Tab
 */
function PauseTokenTab({
  tokenContract,
  isPaused,
  onSuccess,
}: {
  tokenContract?: string;
  isPaused: boolean;
  onSuccess?: () => void;
}) {
  const { trexClient } = useWallet();
  const [isPausing, setIsPausing] = useState(false);
  const [isUnpausing, setIsUnpausing] = useState(false);

  const handlePause = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    setIsPausing(true);

    try {
      const txHash = await trexClient.pauseToken();

      toast.success('Token paused! All transfers are now blocked.');
      onSuccess?.();
    } catch (error: any) {
      console.error('Pause failed:', error);
      toast.error(error.message || 'Failed to pause token');
    } finally {
      setIsPausing(false);
    }
  };

  const handleUnpause = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    setIsUnpausing(true);

    try {
      const txHash = await trexClient.unpauseToken();

      toast.success('Token unpaused! Transfers are now enabled.');
      onSuccess?.();
    } catch (error: any) {
      console.error('Unpause failed:', error);
      toast.error(error.message || 'Failed to unpause token');
    } finally {
      setIsUnpausing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-lg border bg-muted/50">
        <p className="text-sm font-medium">Current Status</p>
        <div className="flex items-center gap-2 mt-2">
          <Badge variant={isPaused ? 'destructive' : 'default'}>
            {isPaused ? 'Paused' : 'Active'}
          </Badge>
          <p className="text-xs text-muted-foreground">
            {isPaused ? 'All transfers are blocked' : 'Transfers are enabled'}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          variant="destructive"
          className="flex-1"
          onClick={handlePause}
          disabled={isPausing || isUnpausing || isPaused}
        >
          {isPausing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Pausing...
            </>
          ) : (
            <>
              <PauseCircle className="mr-2 h-4 w-4" />
              Pause Token
            </>
          )}
        </Button>
        <Button
          variant="default"
          className="flex-1"
          onClick={handleUnpause}
          disabled={isPausing || isUnpausing || !isPaused}
        >
          {isUnpausing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Unpausing...
            </>
          ) : (
            <>
              <PlayCircle className="mr-2 h-4 w-4" />
              Unpause Token
            </>
          )}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        ⚠️ Pausing the token will block all transfers until unpaused
      </p>
    </div>
  );
}

/**
 * Manage Agents Tab
 */
function ManageAgentsTab({ 
  tokenContract,
  onSuccess 
}: { 
  tokenContract?: string;
  onSuccess?: () => void;
}) {
  const { trexClient } = useWallet();
  const [agentAddress, setAgentAddress] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const handleAddAgent = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    if (!agentAddress) {
      toast.error('Please enter an agent address');
      return;
    }

    // Validate address format
    if (!agentAddress.startsWith('zig1')) {
      toast.error('Invalid ZigChain address. Should start with "zig1"');
      return;
    }

    setIsAdding(true);

    try {
      const txHash = await trexClient.addAgent(agentAddress);

      toast.success(
        <div>
          <p className="font-semibold">Agent added successfully!</p>
          <p className="text-xs mt-1">{agentAddress.slice(0, 20)}...</p>
          <p className="text-xs text-muted-foreground">TX: {txHash.slice(0, 16)}...</p>
        </div>
      );

      setAgentAddress('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Add agent failed:', error);
      
      if (error.message?.includes('Unauthorized')) {
        toast.error(
          <div>
            <p className="font-semibold">Authorization Failed</p>
            <p className="text-xs mt-1">
              Only the token Owner can add agents.
              <br />
              Your wallet may not have the required permissions.
            </p>
          </div>,
          { duration: 6000 }
        );
      } else {
        toast.error(error.message || 'Failed to add agent');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveAgent = async () => {
    if (!trexClient || !tokenContract) {
      toast.error('Please connect your wallet and select a token first');
      return;
    }

    if (!agentAddress) {
      toast.error('Please enter an agent address');
      return;
    }

    setIsRemoving(true);

    try {
      const txHash = await trexClient.removeAgent(agentAddress);

      toast.success(
        <div>
          <p className="font-semibold">Agent removed successfully!</p>
          <p className="text-xs mt-1">{agentAddress.slice(0, 20)}...</p>
          <p className="text-xs text-muted-foreground">TX: {txHash.slice(0, 16)}...</p>
        </div>
      );

      setAgentAddress('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Remove agent failed:', error);
      
      if (error.message?.includes('Unauthorized')) {
        toast.error(
          <div>
            <p className="font-semibold">Authorization Failed</p>
            <p className="text-xs mt-1">
              Only the token Owner can remove agents.
            </p>
          </div>,
          { duration: 6000 }
        );
      } else {
        toast.error(error.message || 'Failed to remove agent');
      }
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Alert variant="default" className="border-purple-500/50 bg-purple-50 dark:bg-purple-950/20">
        <Shield className="h-4 w-4 text-purple-600" />
        <AlertTitle className="text-purple-900 dark:text-purple-100">Agent Permissions</AlertTitle>
        <AlertDescription className="text-purple-800 dark:text-purple-200 text-sm">
          Agents can perform privileged operations such as KYC approval, freezing accounts, 
          and updating compliance settings. Only grant agent status to trusted addresses.
        </AlertDescription>
      </Alert>

      <div className="space-y-2">
        <Label htmlFor="agent-address">Agent Address</Label>
        <Input
          id="agent-address"
          placeholder="zig1..."
          value={agentAddress}
          onChange={(e) => setAgentAddress(e.target.value)}
          disabled={isAdding || isRemoving}
        />
        <p className="text-xs text-muted-foreground">
          Enter the ZigChain address to grant or revoke agent permissions
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          variant="default"
          className="flex-1"
          onClick={handleAddAgent}
          disabled={isAdding || isRemoving || !agentAddress}
        >
          {isAdding ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <Users className="mr-2 h-4 w-4" />
              Add Agent
            </>
          )}
        </Button>
        <Button
          variant="destructive"
          className="flex-1"
          onClick={handleRemoveAgent}
          disabled={isAdding || isRemoving || !agentAddress}
        >
          {isRemoving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Removing...
            </>
          ) : (
            <>
              <AlertCircle className="mr-2 h-4 w-4" />
              Remove Agent
            </>
          )}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        ⚠️ Only the token owner can add or remove agents. Agent permissions apply to this specific token.
      </p>
    </div>
  );
}

/**
 * Manage Issuers Tab
 */
function ManageIssuersTab({ 
  tokenContract,
  onSuccess 
}: { 
  tokenContract?: string;
  onSuccess?: () => void;
}) {
  const { trexClient } = useWallet();
  const [issuerAddress, setIssuerAddress] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<number[]>([1, 2]);
  const [isAdding, setIsAdding] = useState(false);

  const handleAddIssuer = async () => {
    if (!trexClient) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (!issuerAddress) {
      toast.error('Please enter issuer address');
      return;
    }

    if (selectedTopics.length === 0) {
      toast.error('Please select at least one topic');
      return;
    }

    setIsAdding(true);

    try {
      const txHash = await trexClient.addTrustedIssuer(issuerAddress, selectedTopics);

      toast.success(
        <div>
          <p className="font-semibold">Trusted issuer added!</p>
          <p className="text-xs mt-1">
            Topics: {selectedTopics.join(', ')}
          </p>
        </div>
      );

      setIssuerAddress('');
      onSuccess?.();
    } catch (error: any) {
      console.error('Add issuer failed:', error);
      
      // Better error messaging for authorization issues
      if (error.message?.includes('Unauthorized')) {
        toast.error(
          <div>
            <p className="font-semibold">Authorization Failed</p>
            <p className="text-xs mt-1">
              Only the TIR contract owner can add trusted issuers.
              <br />
              Your wallet may not have the required permissions.
            </p>
          </div>,
          { duration: 6000 }
        );
      } else {
        toast.error(error.message || 'Failed to add trusted issuer');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const toggleTopic = (topic: number) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="issuer-address">Issuer Address</Label>
        <Input
          id="issuer-address"
          placeholder="zig1..."
          value={issuerAddress}
          onChange={(e) => setIssuerAddress(e.target.value)}
          disabled={isAdding}
        />
      </div>

      <div className="space-y-2">
        <Label>Claim Topics</Label>
        <div className="space-y-2">
          {[
            { id: 1, name: 'KYC (Know Your Customer)' },
            { id: 2, name: 'AML (Anti-Money Laundering)' },
            { id: 3, name: 'Accredited Investor' },
            { id: 4, name: 'Residency Verification' },
          ].map((topic) => (
            <label key={topic.id} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedTopics.includes(topic.id)}
                onChange={() => toggleTopic(topic.id)}
                className="rounded border-input"
                disabled={isAdding}
              />
              <span className="text-sm">{topic.name}</span>
            </label>
          ))}
        </div>
      </div>

      <Button
        className="w-full"
        onClick={handleAddIssuer}
        disabled={isAdding || !issuerAddress || selectedTopics.length === 0}
      >
        {isAdding ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Adding Issuer...
          </>
        ) : (
          <>
            <Users className="mr-2 h-4 w-4" />
            Add Trusted Issuer
          </>
        )}
      </Button>

      <p className="text-xs text-muted-foreground">
        ⚠️ Only trusted issuers can provide claims for identity verification
      </p>
    </div>
  );
}
