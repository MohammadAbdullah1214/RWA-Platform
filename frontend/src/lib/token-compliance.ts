"use client";

import type { TrexClient } from "@/lib/trex-client";
import { CLAIM_TOPIC_NAMES } from "@/types/trex-contracts";

export interface TokenComplianceCheck {
  tokenContract: string;
  identityRegistry?: string;
  trustedIssuersRegistry?: string;
  claimTopicsRegistry?: string;
  onchainIdAddress: string | null;
  requiredTopics: number[];
  missingTopics: number[];
  trustedIssuers: Array<{ issuer: string; topics: number[] }>;
  assignedIssuerWallet?: string;
  eligible: boolean;
}

export function getTopicLabel(topic: number) {
  return CLAIM_TOPIC_NAMES[topic] || `Topic ${topic}`;
}

export async function checkTokenCompliance(
  trexClient: TrexClient,
  tokenContract: string,
  walletAddress: string,
): Promise<TokenComplianceCheck> {
  const normalizedTokenContract = normalizeAddress(tokenContract);
  const normalizedWallet = normalizeAddress(walletAddress);

  if (!normalizedTokenContract.startsWith("zig1")) {
    throw new Error(
      "This asset has no deployed ZigChain token contract, so token requests are unavailable.",
    );
  }

  const context = await trexClient.getTokenRegistryContext(normalizedTokenContract);
  const [topicsResponse, issuersResponse, identity] = await Promise.all([
    trexClient.getRequiredTopics(context.claimTopicsRegistry).catch(() => ({
      topics: [],
    })),
    context.trustedIssuersRegistry
      ? trexClient.getTrustedIssuers(context.trustedIssuersRegistry)
      : Promise.resolve({ issuers: [] }),
    trexClient.resolveOnchainIdentity(normalizedWallet, context.identityRegistry),
  ]);

  const trustedIssuers = issuersResponse.issuers || [];
  const requiredTopics = normalizeRequiredTopics(
    topicsResponse.topics,
    trustedIssuers,
  );

  const claimsByTopic = await Promise.all(
    requiredTopics.map(async (topic) => ({
      topic,
      claims: identity.onchainIdAddress
        ? await trexClient
            .getClaimsByTopic(identity.onchainIdAddress, topic)
            .catch(() => [])
        : [],
    })),
  );

  const missingTopics = claimsByTopic
    .filter(({ topic, claims }) => {
      const trustedForTopic = new Set(
        trustedIssuers
          .filter((issuer) => issuer.topics.includes(topic))
          .map((issuer) => issuer.issuer.toLowerCase()),
      );

      return !claims.some((claim) =>
        trustedForTopic.has(String(claim.issuer).toLowerCase()),
      );
    })
    .map(({ topic }) => topic);

  const assignedIssuer = pickIssuerForTopics(trustedIssuers, missingTopics);

  return {
    tokenContract: normalizedTokenContract,
    identityRegistry: context.identityRegistry,
    trustedIssuersRegistry: context.trustedIssuersRegistry,
    claimTopicsRegistry: context.claimTopicsRegistry,
    onchainIdAddress: identity.onchainIdAddress,
    requiredTopics,
    missingTopics,
    trustedIssuers,
    assignedIssuerWallet: assignedIssuer?.issuer,
    eligible: !!identity.onchainIdAddress && missingTopics.length === 0,
  };
}

function normalizeAddress(value: string) {
  return value.trim().toLowerCase();
}

function normalizeRequiredTopics(
  configuredTopics: number[] | undefined,
  issuers: Array<{ issuer: string; topics: number[] }>,
) {
  if (configuredTopics?.length) {
    return configuredTopics;
  }

  const issuerTopics = new Set(issuers.flatMap((issuer) => issuer.topics));
  const defaultSecurityTopics = [1, 2].filter((topic) =>
    issuerTopics.has(topic),
  );

  return defaultSecurityTopics.length > 0 ? defaultSecurityTopics : [1];
}

function pickIssuerForTopics(
  issuers: Array<{ issuer: string; topics: number[] }>,
  topics: number[],
) {
  if (topics.length === 0) return undefined;

  return (
    issuers.find((issuer) =>
      topics.every((topic) => issuer.topics.includes(topic)),
    ) ||
    issuers.find((issuer) =>
      topics.some((topic) => issuer.topics.includes(topic)),
    )
  );
}
