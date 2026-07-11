'use client';

import { useState, useEffect } from 'react';
import { Check, ChevronsUpDown, Coins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useAssets } from '@/hooks/use-asets';
import { useWallet } from '@/hooks/use-wallet';

interface TokenSelectorProps {
  selectedTokenContract: string | null;
  onSelect: (contract: string, assetId: string, symbol: string) => void;
  className?: string;
}

export function TokenSelector({ selectedTokenContract, onSelect, className }: TokenSelectorProps) {
  const { address, trexClient } = useWallet();
  const { assets, loading } = useAssets({ trexClient, walletAddress: address });
  const [open, setOpen] = useState(false);

  // Auto-select first token if none selected
  useEffect(() => {
    if (!selectedTokenContract && assets.length > 0 && !loading) {
      const firstAsset = assets[0];
      onSelect(firstAsset.tokenContractAddress, firstAsset.id, firstAsset.symbol);
    }
  }, [assets, loading, selectedTokenContract, onSelect]);

  const selectedAsset = assets.find(a => a.tokenContractAddress === selectedTokenContract);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between", className)}
        >
          {selectedAsset ? (
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4" />
              <span className="font-medium">{selectedAsset.symbol}</span>
              <span className="text-muted-foreground text-xs">
                ({selectedAsset.name})
              </span>
            </div>
          ) : loading ? (
            "Loading tokens..."
          ) : (
            "Select token..."
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0">
        <Command>
          <CommandInput placeholder="Search tokens..." />
          <CommandEmpty>No tokens found.</CommandEmpty>
          <CommandGroup>
            {assets.map((asset) => (
              <CommandItem
                key={asset.id}
                value={asset.symbol}
                className="[pointer-events:auto!important]"
                onSelect={() => {
                  onSelect(asset.tokenContractAddress, asset.id, asset.symbol);
                  setOpen(false);
                }}
              >
                <Check
                  className={cn(
                    "mr-2 h-4 w-4",
                    selectedTokenContract === asset.tokenContractAddress ? "opacity-100" : "opacity-0"
                  )}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{asset.symbol}</span>
                    <span className="text-muted-foreground text-sm">
                      {asset.name}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono mt-1">
                    {asset.tokenContractAddress.slice(0, 20)}...
                  </div>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
