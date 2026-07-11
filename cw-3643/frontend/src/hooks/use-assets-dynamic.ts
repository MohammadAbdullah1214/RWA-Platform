/**
 * Use Assets Hook - Enhanced for Public Portal
 * Combines factory token data with user-specific verification and balance
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { TrexClient } from '@/lib/trex-client';
import { CLAIM_TOPIC_NAMES } from '@/types/trex-contracts';

export interface EnhancedAsset {
  // Core token data
  asset_id: number;
  name: string;
  symbol: string;
  decimals: number;
  total_supply: string;
  contract_address: string;
  legal_owner: string; // Issuer address
  
  // Registry addresses
  identity_registry: string;
  trusted_issuers_registry: string;
  claim_topics_registry: string;
  compliance: string;
  
  // Required compliance
  requiredTopics: number[];
  requiredTopicNames: string[];
  
  // User-specific data (if wallet connected)
  balance?: string;
  isVerified?: boolean;
  verificationReason?: string;
  
  // Metadata
  metadata?: string;
}

export interface UseAssetsOptions {
  trexClient: TrexClient | null;
  walletAddress?: string;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
}

export interface UseAssetsReturn {
  assets: EnhancedAsset[];
  loading: boolean;
  error: string | null;
  refreshAssets: () => Promise<void>;
  getAssetById: (assetId: number) => EnhancedAsset | undefined;
}

export function useAssets({
  trexClient,
  walletAddress,
  autoRefresh = false,
  refreshInterval = 30000,
}: UseAssetsOptions): UseAssetsReturn {
  const [assets, setAssets] = useState<EnhancedAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch all assets with enhanced data
   */
  const fetchAssets = useCallback(async () => {
    if (!trexClient) {
      setAssets([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Get all tokens from factory
      const factoryTokens = await trexClient.getAllFactoryTokens();

      // Enhance each token with additional data
      const enhancedAssets = await Promise.all(
        factoryTokens.map(async (token) => {
          try {
            // Factory already provides most data, just need topics and user data
            const topicsResponse = await trexClient.getRequiredTopicsForAsset(token.asset_id);
            const requiredTopics = topicsResponse.topics || [];
            const requiredTopicNames = requiredTopics.map(t => CLAIM_TOPIC_NAMES[t] || `Topic ${t}`);

            // Get token info for decimals and supply if not in factory response
            let decimals = 6; // default
            let totalSupply = '0';
            try {
              const tokenInfo = await trexClient.getTokenInfoForContract(token.contract_address);
              decimals = tokenInfo.decimals;
              totalSupply = tokenInfo.total_supply;
            } catch (err) {
              console.warn(`Could not fetch token info for ${token.contract_address}`);
            }

            // If wallet is connected, get user-specific data
            let balance: string | undefined;
            let isVerified: boolean | undefined;
            let verificationReason: string | undefined;

            if (walletAddress) {
              try {
                // Get balance
                balance = await trexClient.getBalanceForToken(
                  token.contract_address,
                  walletAddress
                );

                // Get verification status
                const verificationResponse = await trexClient.isVerifiedForAsset(
                  token.asset_id,
                  walletAddress
                );
                isVerified = verificationResponse.verified;
                verificationReason = verificationResponse.reason;
              } catch (err) {
                console.error(`Failed to fetch user data for asset ${token.asset_id}:`, err);
                // Continue without user data
              }
            }

            return {
              asset_id: token.asset_id,
              name: token.name,
              symbol: token.symbol,
              decimals,
              total_supply: totalSupply,
              contract_address: token.contract_address,
              legal_owner: token.legal_owner,
              identity_registry: token.identity_registry,
              trusted_issuers_registry: token.trusted_issuers_registry,
              claim_topics_registry: token.claim_topics_registry,
              compliance: token.compliance,
              requiredTopics,
              requiredTopicNames,
              balance,
              isVerified,
              verificationReason,
              metadata: token.metadata,
            } as EnhancedAsset;
          } catch (err) {
            console.error(`Failed to enhance asset ${token.asset_id}:`, err);
            // Return basic data with defaults
            return {
              asset_id: token.asset_id,
              name: token.name,
              symbol: token.symbol,
              decimals: 6,
              total_supply: '0',
              contract_address: token.contract_address,
              legal_owner: token.legal_owner,
              identity_registry: token.identity_registry,
              trusted_issuers_registry: token.trusted_issuers_registry,
              claim_topics_registry: token.claim_topics_registry,
              compliance: token.compliance,
              requiredTopics: [],
              requiredTopicNames: [],
              metadata: token.metadata,
            } as EnhancedAsset;
          }
        })
      );

      setAssets(enhancedAssets);
    } catch (err: any) {
      console.error('Failed to fetch assets:', err);
      setError(err.message || 'Failed to load assets');
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [trexClient, walletAddress]);

  /**
   * Get asset by ID
   */
  const getAssetById = useCallback(
    (assetId: number): EnhancedAsset | undefined => {
      return assets.find((a) => a.asset_id === assetId);
    },
    [assets]
  );

  /**
   * Initial load
   */
  useEffect(() => {
    if (trexClient) {
      fetchAssets();
    } else {
      setAssets([]);
      setLoading(false);
      setError(null);
    }
  }, [trexClient, fetchAssets]);

  /**
   * Auto refresh
   */
  useEffect(() => {
    if (!autoRefresh || !trexClient) return;

    const interval = setInterval(() => {
      fetchAssets();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, trexClient, refreshInterval, fetchAssets]);

  return {
    assets,
    loading,
    error,
    refreshAssets: fetchAssets,
    getAssetById,
  };
}
