'use client';

import { useState, useEffect, useCallback } from 'react';
import { TrexClient } from '@/lib/trex-client';

export interface UserRoles {
  isOwner: boolean;
  isIssuer: boolean;
  isController: boolean;
  isAgent: boolean;
  isIROwner: boolean; // Identity Registry owner
  isTIROwner: boolean; // Trusted Issuers Registry owner
  isComplianceOwner: boolean; // Compliance contract owner
  roles: {
    owner: string;
    issuer: string;
    controller: string;
  } | null;
  irOwner: string | null;
  tirOwner: string | null;
  complianceOwner: string | null;
}

interface UseRoleOptions {
  trexClient?: TrexClient | null;
  walletAddress?: string | null;
}

export function useRole(options?: UseRoleOptions) {
  const { trexClient, walletAddress } = options || {};
  const [userRoles, setUserRoles] = useState<UserRoles>({
    isOwner: false,
    isIssuer: false,
    isController: false,
    isAgent: false,
    isIROwner: false,
    isTIROwner: false,
    isComplianceOwner: false,
    roles: null,
    irOwner: null,
    tirOwner: null,
    complianceOwner: null,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRoles = useCallback(async () => {
    if (!trexClient || !walletAddress) {
      console.log('Skipping role load - wallet not connected');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch all roles in parallel
      const [rolesResponse, isAgentResponse, irOwner, tirOwner, complianceOwner] = await Promise.all([
        trexClient.getRoles(),
        trexClient.isAgent(walletAddress),
        trexClient.getIdentityRegistryOwner().catch(() => null),
        trexClient.getTrustedIssuersRegistryOwner().catch(() => null),
        trexClient.getComplianceOwner().catch(() => null),
      ]);

      setUserRoles({
        // Token contract roles
        isOwner: rolesResponse.owner === walletAddress,
        isIssuer: rolesResponse.issuer === walletAddress,
        isController: rolesResponse.controller === walletAddress,
        isAgent: isAgentResponse,
        roles: rolesResponse,
        // TREX system contract owners
        isIROwner: irOwner === walletAddress,
        isTIROwner: tirOwner === walletAddress,
        isComplianceOwner: complianceOwner === walletAddress,
        irOwner,
        tirOwner,
        complianceOwner,
      });
    } catch (err: any) {
      console.error('Failed to load roles:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [trexClient, walletAddress]);

  // Auto-load roles when wallet connects
  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  return {
    ...userRoles,
    loading,
    error,
    loadRoles,
  };
}
