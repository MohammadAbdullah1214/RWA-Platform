/**
 * TREX Contract Client
 * Unified interface for interacting with TREX security token contracts
 */

import { SigningCosmWasmClient, CosmWasmClient } from '@cosmjs/cosmwasm-stargate';
import { GasPrice } from '@cosmjs/stargate';
import { TREX_CONTRACTS, getZigChainConfig } from './zigchain-config';
import { IRSQueryMsg } from '@/types/contracts';
import type {
  TokenInfo,
  MintingCapResponse,
  BalanceResponse,
  TokenQueryMsg,
  TokenExecuteMsg,
  IsVerifiedResponse,
  IdentityResponse,
  IRQueryMsg,
  IRExecuteMsg,
  TIRQueryMsg,
  TIRExecuteMsg,
  AllIssuersResponse,
  CTRQueryMsg,
  CTRExecuteMsg,
  RequiredTopicsResponse,
  OIDQueryMsg,
  OIDExecuteMsg,
  ClaimResponse,
  ClaimsByTopicResponse,
  CanTransferResponse,
  ComplianceQueryMsg,
  ComplianceExecuteMsg,
  ComplianceConfigResponse,
  ComplianceModulesResponse,
  ComplianceModuleType,
  ModuleInfoResponse,
  MaxBalanceModuleConfigResponse,
  MaxBalanceModuleInstantiateMsg,
  MaxBalanceModuleQueryMsg,
  TrackedBalanceResponse,
  MaxHoldersModuleConfigResponse,
  MaxHoldersModuleInstantiateMsg,
  MaxHoldersModuleQueryMsg,
  TimeLockModuleConfigResponse,
  TimeLockModuleInstantiateMsg,
  TimeLockModuleQueryMsg,
  TransferWindowModuleConfigResponse,
  TransferWindowModuleInstantiateMsg,
  TransferWindowModuleQueryMsg,
  ConditionalTransferModuleInstantiateMsg,
  ConditionalTransferModuleQueryMsg,
  ApprovalResponse,
  Coin,
  OIDInstantiateMsg,
  TrexToken,
  UserIdentity,
  TrexCompliance,
  FactoryConfig,
  TokenInfoFromFactory,
  AllTokensResponse,
  FactoryQueryMsg,
  FactoryExecuteMsg,
} from '@/types/trex-contracts';

export class TrexClient {
  private client: CosmWasmClient | SigningCosmWasmClient;
  private walletAddress?: string;

  constructor(client: CosmWasmClient | SigningCosmWasmClient, walletAddress?: string) {
    this.client = client;
    this.walletAddress = walletAddress;
  }

  /**
   * Create a read-only client (queries only)
   */
  static async connectReadOnly(): Promise<TrexClient> {
    const config = getZigChainConfig();
    const client = await CosmWasmClient.connect(config.rpcEndpoint);
    return new TrexClient(client);
  }

  /**
   * Create a signing client (queries + transactions)
   */
  static async connectWithSigner(
    signer: any,
    walletAddress: string
  ): Promise<TrexClient> {
    const config = getZigChainConfig();
    const client = await SigningCosmWasmClient.connectWithSigner(
      config.rpcEndpoint,
      signer,
      {
        gasPrice: GasPrice.fromString(config.gasPrice),
      }
    );
    return new TrexClient(client, walletAddress);
  }

  // ========================================
  // TOKEN CONTRACT QUERIES
  // ========================================

  /**
   * Get token information (name, symbol, decimals, supply)
   */
  async getTokenInfo(): Promise<TokenInfo> {
    const query: TokenQueryMsg = { token_info: {} };
    return await this.client.queryContractSmart(TREX_CONTRACTS.token, query);
  }

  /**
   * Get token balance for an address (RWASEC tokens, not native ZIG)
   */
  async getBalance(address: string): Promise<string> {
    const query: TokenQueryMsg = { balance: { address } };
    // Contract returns balance as a raw string, not wrapped in an object
    const response: string = await this.client.queryContractSmart(
      TREX_CONTRACTS.token,
      query
    );
    return response;
  }

  /**
   * Get native ZIG balance for an address
   */
  async getNativeBalance(address: string): Promise<string> {
    try {
      const client = this.client as SigningCosmWasmClient;
      const balance = await client.getBalance(address, 'uzig');
      return balance.amount;
    } catch (error) {
      console.error('Failed to fetch native balance:', error);
      return '0';
    }
  }

  /**
   * Get comprehensive token data
   */
  async getTokenData(): Promise<TrexToken> {
    const info = await this.getTokenInfo();
    return {
      address: TREX_CONTRACTS.token,
      name: info.name,
      symbol: info.symbol,
      decimals: info.decimals,
      totalSupply: info.total_supply,
      isPaused: false, // TODO: Add pause query
    };
  }

  /**
   * Check if an address is frozen
   */
  async isFrozen(address: string): Promise<boolean> {
    const msg: TokenQueryMsg = { frozen: { address } };
    const response = await this.client.queryContractSmart(TREX_CONTRACTS.token, msg);
    return response;
  }

  // ========================================
  // TOKEN CONTRACT EXECUTIONS
  // ========================================

  /**
   * Transfer tokens to another address
   */
  async transfer(recipient: string, amount: string, memo?: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { transfer: { recipient, amount } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      memo
    );
    return result.transactionHash;
  }

  /**
   * Mint new tokens (issuer only)
   * @param recipient - Address to receive minted tokens
   * @param amount - Amount in micro units
   * @param tokenContract - Optional specific token contract (defaults to env token)
   */
  async mint(recipient: string, amount: string, tokenContract?: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { mint: { recipient, amount } };
    const contract = tokenContract || TREX_CONTRACTS.token;
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      contract,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Burn tokens
   */
  async burn(amount: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { burn: { amount } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Force burn tokens from any address (agent/issuer only)
   * Used for buybacks, redemptions, corporate actions, compliance enforcement
   * @param from - Address to burn tokens from
   * @param amount - Amount in micro units
   * @param tokenContract - Optional specific token contract (defaults to env token)
   */
  async forceBurn(from: string, amount: string, tokenContract?: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { force_burn: { from, amount } };
    const contract = tokenContract || TREX_CONTRACTS.token;
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      contract,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Freeze an address (admin only)
   */
  async freezeAddress(address: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { freeze: { address } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Unfreeze an address (admin only)
   */
  async unfreezeAddress(address: string): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { unfreeze: { address } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Pause all token transfers (admin only)
   */
  async pauseToken(): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { pause: {} };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Unpause token transfers (admin only)
   */
  async unpauseToken(): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { unpause: {} };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Batch set KYC status for multiple addresses (agent/owner only)
   */
  async batchSetKyc(updates: Array<{ address: string; status: string }>): Promise<string> {
    this.ensureSigner();
    const msg: TokenExecuteMsg = { batch_set_kyc: { updates } };
    console.log('Batch setting KYC status:', { count: updates.length });
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // COMPLIANCE EXECUTIONS
  // ========================================

  /**
   * Set transfer limit for a specific address (compliance contract)
   */
  async setAddressTransferLimit(address: string, limit?: string): Promise<string> {
    this.ensureSigner();
    const msg: ComplianceExecuteMsg = {
      set_per_address_limit: { address, limit },
    };
    console.log('Setting transfer limit:', { address, limit });
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.compliance,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Set allowed countries for compliance (compliance contract)
   */
  async setAllowedCountries(countries?: string[]): Promise<string> {
    this.ensureSigner();
    const msg: ComplianceExecuteMsg = {
      set_allowed_countries: { countries },
    };
    console.log('Setting allowed countries:', { countries });
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.compliance,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Register a compliance module (e.g. time_lock, max_balance, ...) on a hub.
   * The hub owner must sign; `complianceAddr` is the per-asset hub address.
   */
  async addComplianceModuleAt(complianceAddr: string, module: string, name: string): Promise<string> {
    this.ensureSigner();
    const msg: ComplianceExecuteMsg = { add_module: { module, name } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      complianceAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Unregister a compliance module from a hub.
   */
  async removeComplianceModuleAt(complianceAddr: string, module: string): Promise<string> {
    this.ensureSigner();
    const msg: ComplianceExecuteMsg = { remove_module: { module } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      complianceAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Bind (or clear) the token contract allowed to call the hub's settlement
   * callbacks. Required so Transferred/Created/Destroyed can't be spoofed.
   */
  async setComplianceTokenAt(complianceAddr: string, tokenAddr?: string): Promise<string> {
    this.ensureSigner();
    const msg: ComplianceExecuteMsg = { set_token: { addr: tokenAddr } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      complianceAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // COMPLIANCE MODULE OPERATIONS
  // ========================================

  /**
   * Read a module's self-reported type and metadata from ModuleInfo {}.
   */
  async getComplianceModuleInfoAt(moduleAddr: string): Promise<ModuleInfoResponse> {
    return await this.client.queryContractSmart(moduleAddr, { module_info: {} });
  }

  /**
   * Convenience helper for branching UI on a module contract's self-reported type.
   */
  async getComplianceModuleTypeAt(moduleAddr: string): Promise<ComplianceModuleType> {
    const info = await this.getComplianceModuleInfoAt(moduleAddr);
    return info.name;
  }

  /**
   * Fetch a contract's on-chain code ID (used to distinguish patched vs legacy hubs).
   */
  async getContractCodeId(contractAddr: string): Promise<number> {
    const contractInfo = await this.client.getContract(contractAddr);
    return contractInfo.codeId;
  }

  /**
   * Deploy a max_balance_module pointed at a compliance hub.
   */
  async deployMaxBalanceModule(
    complianceHub: string,
    config: { owner?: string; max_balance?: string | null }
  ): Promise<string> {
    const msg: MaxBalanceModuleInstantiateMsg = {
      owner: config.owner || this.requireWalletAddress(),
      compliance_hub: complianceHub,
      max_balance: config.max_balance ?? null,
    };
    return await this.instantiateContract(
      TREX_CONTRACTS.maxBalanceModuleCodeId,
      msg,
      this.buildModuleLabel('MaxBalance', complianceHub)
    );
  }

  /**
   * Deploy a max_holders_module pointed at a compliance hub.
   */
  async deployMaxHoldersModule(
    complianceHub: string,
    config: { owner?: string; max_holders?: number | null }
  ): Promise<string> {
    const msg: MaxHoldersModuleInstantiateMsg = {
      owner: config.owner || this.requireWalletAddress(),
      compliance_hub: complianceHub,
      max_holders: config.max_holders ?? null,
    };
    return await this.instantiateContract(
      TREX_CONTRACTS.maxHoldersModuleCodeId,
      msg,
      this.buildModuleLabel('MaxHolders', complianceHub)
    );
  }

  /**
   * Deploy a time_lock_module pointed at a compliance hub.
   */
  async deployTimeLockModule(
    complianceHub: string,
    config: { owner?: string; unlock_time?: number | null }
  ): Promise<string> {
    const msg: TimeLockModuleInstantiateMsg = {
      owner: config.owner || this.requireWalletAddress(),
      compliance_hub: complianceHub,
      unlock_time: config.unlock_time ?? null,
    };
    return await this.instantiateContract(
      TREX_CONTRACTS.timeLockModuleCodeId,
      msg,
      this.buildModuleLabel('TimeLock', complianceHub)
    );
  }

  /**
   * Deploy a transfer_window_module pointed at a compliance hub.
   */
  async deployTransferWindowModule(
    complianceHub: string,
    config: { owner?: string; open: boolean }
  ): Promise<string> {
    const msg: TransferWindowModuleInstantiateMsg = {
      owner: config.owner || this.requireWalletAddress(),
      compliance_hub: complianceHub,
      open: config.open,
    };
    return await this.instantiateContract(
      TREX_CONTRACTS.transferWindowModuleCodeId,
      msg,
      this.buildModuleLabel('TransferWindow', complianceHub)
    );
  }

  /**
   * Deploy a conditional_transfer_module pointed at a compliance hub.
   */
  async deployConditionalTransferModule(
    complianceHub: string,
    config: { owner?: string }
  ): Promise<string> {
    const msg: ConditionalTransferModuleInstantiateMsg = {
      owner: config.owner || this.requireWalletAddress(),
      compliance_hub: complianceHub,
    };
    return await this.instantiateContract(
      TREX_CONTRACTS.conditionalTransferModuleCodeId,
      msg,
      this.buildModuleLabel('ConditionalTransfer', complianceHub)
    );
  }

  async getMaxBalanceModuleConfig(moduleAddr: string): Promise<MaxBalanceModuleConfigResponse> {
    const query: MaxBalanceModuleQueryMsg = { config: {} };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async getMaxBalanceTrackedBalance(moduleAddr: string, address: string): Promise<TrackedBalanceResponse> {
    const query: MaxBalanceModuleQueryMsg = { tracked_balance: { address } };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async getMaxHoldersModuleConfig(moduleAddr: string): Promise<MaxHoldersModuleConfigResponse> {
    const query: MaxHoldersModuleQueryMsg = { config: {} };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async getTimeLockModuleConfig(moduleAddr: string): Promise<TimeLockModuleConfigResponse> {
    const query: TimeLockModuleQueryMsg = { config: {} };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async getTransferWindowModuleConfig(moduleAddr: string): Promise<TransferWindowModuleConfigResponse> {
    const query: TransferWindowModuleQueryMsg = { config: {} };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async getConditionalTransferApproval(
    moduleAddr: string,
    from: string,
    to: string
  ): Promise<ApprovalResponse> {
    const query: ConditionalTransferModuleQueryMsg = { approval: { from, to } };
    return await this.client.queryContractSmart(moduleAddr, query);
  }

  async setModuleExempt(moduleAddr: string, address: string, exempt: boolean): Promise<string> {
    return await this.executeContract(moduleAddr, { set_exempt: { address, exempt } });
  }

  async setMaxBalance(moduleAddr: string, maxBalance?: string | null): Promise<string> {
    return await this.executeContract(moduleAddr, { set_max_balance: { max_balance: maxBalance ?? null } });
  }

  async setMaxHolders(moduleAddr: string, maxHolders?: number | null): Promise<string> {
    return await this.executeContract(moduleAddr, { set_max_holders: { max_holders: maxHolders ?? null } });
  }

  async setUnlockTime(moduleAddr: string, unlockTime?: number | null): Promise<string> {
    return await this.executeContract(moduleAddr, { set_unlock_time: { unlock_time: unlockTime ?? null } });
  }

  async openTransferWindow(moduleAddr: string, closesAt?: number | null): Promise<string> {
    return await this.executeContract(moduleAddr, { open_window: { closes_at: closesAt ?? null } });
  }

  async closeTransferWindow(moduleAddr: string): Promise<string> {
    return await this.executeContract(moduleAddr, { close_window: {} });
  }

  async bootstrapModuleBalances(moduleAddr: string, balances: Array<[string, string]>): Promise<string> {
    return await this.executeContract(moduleAddr, { bootstrap_balances: { balances } });
  }

  async approveConditionalTransfer(
    moduleAddr: string,
    from: string,
    to: string,
    amount: string
  ): Promise<string> {
    return await this.executeContract(moduleAddr, { approve_transfer: { from, to, amount } });
  }

  async revokeConditionalTransferApproval(moduleAddr: string, from: string, to: string): Promise<string> {
    return await this.executeContract(moduleAddr, { revoke_approval: { from, to } });
  }

  async updateModuleOwner(moduleAddr: string, owner: string): Promise<string> {
    return await this.executeContract(moduleAddr, { update_owner: { owner } });
  }

  async updateModuleHub(moduleAddr: string, complianceHub: string): Promise<string> {
    return await this.executeContract(moduleAddr, { update_hub: { compliance_hub: complianceHub } });
  }

  // ========================================
  // IDENTITY REGISTRY QUERIES
  // ========================================

  /**
   * Check if a wallet is verified (has required claims)
   */
  async isVerified(wallet: string): Promise<IsVerifiedResponse> {
    const query: IRQueryMsg = { is_verified: { wallet } };
    return await this.client.queryContractSmart(TREX_CONTRACTS.identityRegistry, query);
  }

  /**
   * Get identity information for a wallet
   */
  async getIdentity(wallet: string): Promise<IdentityResponse> {
    const query: IRQueryMsg = { identity: { wallet } };
    return await this.client.queryContractSmart(TREX_CONTRACTS.identityRegistry, query);
  }

  /**
   * Get comprehensive user identity data
   */
  async getUserIdentity(wallet: string): Promise<UserIdentity> {
    const [identity, verification] = await Promise.all([
      this.getIdentity(wallet),
      this.isVerified(wallet),
    ]);

    let claims = [];
    if (identity.identity_addr) {
      try {
        // Fetch ALL claims from topics 1-10 (not just required topics)
        // This allows users to see all claims added to their OnchainID
        const allTopics = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        const claimPromises = allTopics.map((topic) =>
          this.getClaimsByTopic(identity.identity_addr!, topic).catch(() => [])
        );
        const claimResults = await Promise.all(claimPromises);
        claims = claimResults.flat();
      } catch (error) {
        console.error('Failed to fetch claims:', error);
      }
    }

    return {
      wallet,
      onchainIdAddress: identity.identity_addr,
      country: identity.country,
      isVerified: verification.verified,
      verificationReason: verification.reason,
      claims,
    };
  }

  // ========================================
  // IDENTITY REGISTRY EXECUTIONS
  // ========================================

  /**
   * Register an identity in the registry
   */
  async registerIdentity(
    wallet: string,
    identityAddr: string,
    country?: string
  ): Promise<string> {
    this.ensureSigner();
    const msg: IRExecuteMsg = {
      register_identity: { wallet, identity_addr: identityAddr, country },
    };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.identityRegistry,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Unregister an identity
   */
  async unregisterIdentity(wallet: string): Promise<string> {
    this.ensureSigner();
    const msg: IRExecuteMsg = { unregister_identity: { wallet } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.identityRegistry,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // ONCHAINID OPERATIONS
  // ========================================

  /**
   * Instantiate a new OnChainID contract FOR an investor
   * This should be called by KYC Provider, NOT by the investor themselves
   * @param investorWallet - The wallet address of the investor who will own this OnchainID
   * @param label - Optional label for the contract
   * @returns The address of the created OnchainID contract
   */
  async createOnChainIdForInvestor(investorWallet: string, label?: string): Promise<string> {
    this.ensureSigner();
    // The owner of OnchainID is the investor, but KYC Provider instantiates it
    // Pass TIR address for claim validation at contract level
    const msg: OIDInstantiateMsg = { 
      owner: investorWallet,
      trusted_issuers: TREX_CONTRACTS.trustedIssuers // Enable TIR validation
    };
    const result = await (this.client as SigningCosmWasmClient).instantiate(
      this.walletAddress!, // KYC Provider's wallet pays and instantiates
      TREX_CONTRACTS.onchainIdCodeId,
      msg,
      label || `OnChainID-${investorWallet.slice(0, 10)}`,
      'auto'
    );
    return result.contractAddress;
  }

  /**
   * @deprecated Use createOnChainIdForInvestor instead
   * Legacy method for backward compatibility
   */
  async createOnChainId(owner: string, label?: string): Promise<string> {
    return this.createOnChainIdForInvestor(owner, label);
  }

  /**
   * Add a claim to an OnChainID
   */
  async addClaim(
    identityAddr: string,
    topic: number,
    data: string,
    uri: string,
    expiresAt?: number
  ): Promise<string> {
    this.ensureSigner();
    
    const msg = {
      add_claim: {
        topic,
        issuer: this.walletAddress!,
        data,
        uri,
        expires_at: expiresAt || Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60), // Default: 1 year
      },
    };
    
    console.log('AddClaim message:', JSON.stringify(msg, null, 2));
    console.log('Identity address:', identityAddr);
    console.log('Sender address:', this.walletAddress);
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      identityAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Revoke a claim from an OnChainID
   */
  async revokeClaim(
    identityAddr: string,
    topic: number,
    claimId: number
  ): Promise<string> {
    this.ensureSigner();
    
    const msg = {
      revoke_claim: {
        topic,
        claim_id: claimId,
      },
    };
    
    console.log('RevokeClaim message:', JSON.stringify(msg, null, 2));
    console.log('Identity address:', identityAddr);
    console.log('Sender address:', this.walletAddress);
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      identityAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Get a specific claim from an OnChainID
   */
  async getClaim(identityAddr: string, topic: number, issuer: string): Promise<ClaimResponse> {
    const query: OIDQueryMsg = { get_claim: { topic, issuer } };
    return await this.client.queryContractSmart(identityAddr, query);
  }

  /**
   * Get all claims for a topic from an OnChainID
   */
  async getClaimsByTopic(identityAddr: string, topic: number): Promise<any[]> {
    const query: OIDQueryMsg = { claims_by_topic: { topic } };
    // Contract returns Vec<ClaimResponse> directly, not wrapped in an object
    const claims = await this.client.queryContractSmart(identityAddr, query);
    return Array.isArray(claims) ? claims : [];
  }

  // ========================================
  // COMPLIANCE QUERIES
  // ========================================

  /**
   * Check if a transfer would be compliant
   */
  async canTransfer(from: string, to: string, amount: string): Promise<CanTransferResponse> {
    const query: ComplianceQueryMsg = {
      can_transfer: { token: TREX_CONTRACTS.token, from, to, amount },
    };
    return await this.client.queryContractSmart(TREX_CONTRACTS.compliance, query);
  }

  /**
   * Get comprehensive compliance data
   */
  async getComplianceData(): Promise<TrexCompliance> {
    const [requiredTopics, trustedIssuers] = await Promise.all([
      this.getRequiredTopics(),
      this.getTrustedIssuers(),
    ]);

    return {
      canTransfer: true,
      requiredTopics: requiredTopics.topics,
      trustedIssuers: trustedIssuers.issuers,
    };
  }

  /**
   * Get a compliance hub's config (owner, bound token, registered module count, ...)
   * Accepts an explicit contract address since each asset has its own hub.
   */
  async getComplianceConfigAt(complianceAddr: string): Promise<ComplianceConfigResponse> {
    const query: ComplianceQueryMsg = { config: {} };
    return await this.client.queryContractSmart(complianceAddr, query);
  }

  /**
   * List the compliance modules registered on a given hub
   */
  async getComplianceModulesAt(complianceAddr: string): Promise<ComplianceModulesResponse> {
    const query: ComplianceQueryMsg = { modules: {} };
    return await this.client.queryContractSmart(complianceAddr, query);
  }

  // ========================================
  // TRUSTED ISSUERS REGISTRY
  // ========================================

  /**
   * Get all trusted issuers
   */
  async getTrustedIssuers(): Promise<AllIssuersResponse> {
    const query: TIRQueryMsg = { all_issuers: {} };
    return await this.client.queryContractSmart(TREX_CONTRACTS.trustedIssuers, query);
  }

  /**
   * Check if a wallet is a trusted issuer and for which topics
   */
  async getIssuerTopics(issuer: string): Promise<number[] | null> {
    try {
      const query: TIRQueryMsg = { issuer_topics: { issuer } };
      const result: { issuer: string; topics: number[] } = await this.client.queryContractSmart(
        TREX_CONTRACTS.trustedIssuers,
        query
      );
      return result.topics.length > 0 ? result.topics : null;
    } catch (error) {
      return null; // Not a trusted issuer
    }
  }

  /**
   * Check if a wallet is a trusted issuer for a specific topic
   */
  async isIssuerForTopic(issuer: string, topic: number): Promise<boolean> {
    try {
      const query: TIRQueryMsg = { is_issuer_for_topic: { issuer, topic } };
      const result: { issuer: string; topic: number; allowed: boolean } = 
        await this.client.queryContractSmart(TREX_CONTRACTS.trustedIssuers, query);
      return result.allowed;
    } catch (error) {
      return false;
    }
  }

  /**
   * Add a trusted issuer (admin only)
   */
  async addTrustedIssuer(issuer: string, topics: number[]): Promise<string> {
    this.ensureSigner();
    const msg: TIRExecuteMsg = { add_issuer: { issuer, topics } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.trustedIssuers,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // CLAIM TOPICS REGISTRY
  // ========================================

  /**
   * Get required claim topics
   */
  async getRequiredTopics(): Promise<RequiredTopicsResponse> {
    const query: CTRQueryMsg = { required_topics: {} };
    return await this.client.queryContractSmart(TREX_CONTRACTS.claimTopics, query);
  }

  /**
   * Set required claim topics (admin only)
   */
  async setRequiredTopics(topics: number[]): Promise<string> {
    this.ensureSigner();
    const msg: CTRExecuteMsg = { set_required_topics: { topics } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.claimTopics,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // ROLE MANAGEMENT
  // ========================================

  /**
   * Get all roles (owner, issuer, controller)
   */
  async getRoles(): Promise<{ owner: string; issuer: string; controller: string }> {
    const query = { roles: {} };
    return await this.client.queryContractSmart(TREX_CONTRACTS.token, query);
  }

  /**
   * Check if an address is an agent
   */
  async isAgent(address: string): Promise<boolean> {
    const { agents } = await this.getAgents();
    return agents.includes(address);
  }

  /**
   * Get all agents
   */
  async getAgents(): Promise<{ agents: string[] }> {
    const query = { agents: {} };
    return await this.client.queryContractSmart(TREX_CONTRACTS.token, query);
  }

  /**
   * Get Identity Registry owner
   */
  async getIdentityRegistryOwner(): Promise<string> {
    const query = { config: {} };
    const response = await this.client.queryContractSmart(TREX_CONTRACTS.identityRegistry, query);
    return response.owner;
  }

  /**
   * Get Trusted Issuers Registry owner
   * TIR doesn't have config query, owner is stored as contract admin
   */
  async getTrustedIssuersRegistryOwner(): Promise<string> {
    const contractInfo = await this.client.getContract(TREX_CONTRACTS.trustedIssuers);
    return contractInfo.admin || '';
  }

  /**
   * Get Compliance Contract owner
   */
  async getComplianceOwner(): Promise<string> {
    const query = { config: {} };
    const response = await this.client.queryContractSmart(TREX_CONTRACTS.compliance, query);
    return response.owner;
  }

  /**
   * Get Claim Topics Registry owner
   * CTR doesn't have config query, owner is stored as contract admin
   */
  async getClaimTopicsRegistryOwner(): Promise<string> {
    const contractInfo = await this.client.getContract(TREX_CONTRACTS.claimTopics);
    return contractInfo.admin || '';
  }

  /**
   * Update owner (owner only)
   */
  async updateOwner(newOwner: string): Promise<string> {
    this.ensureSigner();
    const msg = { update_owner: { owner: newOwner } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Update issuer (owner only)
   */
  async updateIssuer(newIssuer: string): Promise<string> {
    this.ensureSigner();
    const msg = { update_issuer: { issuer: newIssuer } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Update controller (owner only)
   */
  async updateController(newController: string): Promise<string> {
    this.ensureSigner();
    const msg = { update_controller: { controller: newController } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Add an agent (owner only)
   */
  async addAgent(agent: string): Promise<string> {
    this.ensureSigner();
    const msg = { add_agent: { address: agent } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  /**
   * Remove an agent (owner only)
   */
  async removeAgent(agent: string): Promise<string> {
    this.ensureSigner();
    const msg = { remove_agent: { address: agent } };
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  // ========================================
  // RWA ASSET MANAGEMENT
  // ========================================

  /**
   * Query all assets from the token contract
   */
  async getAllAssets(startAfter?: number, limit?: number): Promise<AssetInfo[]> {
    // Note: Contract needs AllAssets query added
    // For now, we'll iterate through known asset IDs
    const assets: AssetInfo[] = [];
    const maxAssets = limit || 100;
    const start = startAfter || 1;
    
    for (let id = start; id <= start + maxAssets; id++) {
      try {
        const asset = await this.getAssetInfo(id);
        assets.push(asset);
      } catch (error) {
        // Asset ID doesn't exist, stop iteration
        break;
      }
    }
    
    return assets;
  }

  /**
   * Query single asset information
   */
  async getAssetInfo(assetId: number): Promise<AssetInfo> {
    const query = { asset_info: { asset_id: assetId } };
    const response: AssetInfoResponse = await this.client.queryContractSmart(
      TREX_CONTRACTS.token,
      query
    );
    
    return {
      id: response.asset_id,
      referenceId: response.reference_id,
      description: response.description,
      legalOwner: response.legal_owner,
      metadata: response.metadata ? JSON.parse(response.metadata) : null,
      totalTokenized: response.total_tokenized,
    };
  }

  /**
   * Create a new asset (owner only)
   */
  async createAsset(assetData: CreateAssetParams): Promise<CreateAssetResult> {
    this.ensureSigner();
    
    // Serialize metadata to JSON string
    const metadataString = JSON.stringify({
      name: assetData.name,
      type: assetData.type,
      location: assetData.location,
      underlyingValue: assetData.underlyingValue,
      currency: assetData.currency || 'USD',
      ...assetData.additionalMetadata,
    });
    
    const msg = {
      create_asset: {
        reference_id: assetData.referenceId,
        description: assetData.description,
        legal_owner: assetData.legalOwner,
        metadata: metadataString,
      },
    };
    
    console.log('Creating asset with message:', JSON.stringify(msg, null, 2));
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      'Create new RWA asset'
    );
    
    // Extract asset_id from events
    const createEvent = result.events.find((e) => e.type === 'wasm');
    const assetIdAttr = createEvent?.attributes.find((a) => a.key === 'asset_id');
    const assetId = assetIdAttr ? parseInt(assetIdAttr.value) : 0;
    
    return {
      assetId,
      txHash: result.transactionHash,
    };
  }

  /**
   * Issue tokens for an asset (issuer only)
   * Creates an issuance request that needs controller approval
   */
  async issueAsset(
    assetId: number,
    recipient: string,
    amount: string
  ): Promise<IssueAssetResult> {
    this.ensureSigner();
    
    const msg = {
      issue_asset: {
        asset_id: assetId,
        recipient,
        amount,
      },
    };
    
    console.log('Issuing asset with message:', JSON.stringify(msg, null, 2));
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      `Issue tokens for asset ${assetId}`
    );
    
    // Extract request_id from events
    const issueEvent = result.events.find((e) => e.type === 'wasm');
    const requestIdAttr = issueEvent?.attributes.find((a) => a.key === 'request_id');
    const requestId = requestIdAttr ? parseInt(requestIdAttr.value) : 0;
    
    return {
      requestId,
      txHash: result.transactionHash,
    };
  }

  /**
   * Approve an issuance request (controller only)
   * This actually mints the tokens
   */
  async approveIssue(requestId: number): Promise<string> {
    this.ensureSigner();
    
    const msg = {
      approve_issue: {
        request_id: requestId,
      },
    };
    
    console.log('Approving issuance with message:', JSON.stringify(msg, null, 2));
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      `Approve issuance request ${requestId}`
    );
    
    return result.transactionHash;
  }

  /**
   * Request redemption of asset tokens
   */
  async requestRedemption(
    assetId: number,
    amount: string,
    reason?: string
  ): Promise<RequestRedemptionResult> {
    this.ensureSigner();
    
    const msg = {
      request_redemption: {
        asset_id: assetId,
        amount,
        reason,
      },
    };
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      `Request redemption for asset ${assetId}`
    );
    
    // Extract request_id from events
    const redeemEvent = result.events.find((e) => e.type === 'wasm');
    const requestIdAttr = redeemEvent?.attributes.find((a) => a.key === 'request_id');
    const requestId = requestIdAttr ? parseInt(requestIdAttr.value) : 0;
    
    return {
      requestId,
      txHash: result.transactionHash,
    };
  }

  /**
   * Approve a redemption request (controller only)
   */
  async approveRedemption(requestId: number): Promise<string> {
    this.ensureSigner();
    
    const msg = {
      approve_redemption: {
        request_id: requestId,
      },
    };
    
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.token,
      msg,
      'auto',
      `Approve redemption request ${requestId}`
    );
    
    return result.transactionHash;
  }

  /**
   * Query redemption requests
   */
  async getRedemptionRequests(
    startAfter?: number,
    limit?: number
  ): Promise<RedemptionRequest[]> {
    const query = {
      redemption_requests: {
        start_after: startAfter,
        limit: limit || 10,
      },
    };
    
    const response: RedemptionRequestResponse[] = await this.client.queryContractSmart(
      TREX_CONTRACTS.token,
      query
    );
    
    return response.map((r) => ({
      id: r.id,
      assetId: r.asset_id,
      requester: r.requester,
      amount: r.amount,
      approved: r.approved,
      reason: r.reason,
    }));
  }

  // ========================================
  // UTILITIES
  // ========================================

  /**
   * Get the current wallet address
   */
  getWalletAddress(): string | undefined {
    return this.walletAddress;
  }

  /**
   * Check if client can sign transactions
   */
  canSign(): boolean {
    return this.walletAddress !== undefined && 'execute' in this.client;
  }

  private requireWalletAddress(): string {
    this.ensureSigner();
    return this.walletAddress!;
  }

  private buildModuleLabel(prefix: string, complianceHub: string): string {
    return `${prefix}-${complianceHub.slice(-6)}`;
  }

  private async executeContract(contractAddr: string, msg: Record<string, unknown>): Promise<string> {
    this.ensureSigner();
    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      contractAddr,
      msg,
      'auto'
    );
    return result.transactionHash;
  }

  private async instantiateContract<T>(codeId: number, msg: T, label: string): Promise<string> {
    this.ensureSigner();
    const result = await (this.client as SigningCosmWasmClient).instantiate(
      this.walletAddress!,
      codeId,
      msg,
      label,
      'auto'
    );
    return result.contractAddress;
  }

  /**
   * Ensure the client has signing capabilities
   */
  private ensureSigner(): void {
    if (!this.canSign()) {
      throw new Error('Signing client required. Please connect your wallet first.');
    }
  }

  // ========================================
  // FACTORY CONTRACT METHODS
  // ========================================

  /**
   * Get factory configuration
   */
  async getFactoryConfig(): Promise<FactoryConfig> {
    if (!TREX_CONTRACTS.factory || TREX_CONTRACTS.factory.trim() === '') {
      throw new Error('Factory contract not configured. This deployment uses a single token architecture.');
    }
    const query: FactoryQueryMsg = { config: {} };
    const response: { data: FactoryConfig } = await this.client.queryContractSmart(
      TREX_CONTRACTS.factory,
      query
    );
    return response.data;
  }

  /**
   * Get token info by asset ID from factory
   */
  async getTokenByAssetId(assetId: number): Promise<TokenInfoFromFactory> {
    if (!TREX_CONTRACTS.factory || TREX_CONTRACTS.factory.trim() === '') {
      throw new Error('Factory contract not configured. This deployment uses a single token architecture.');
    }
    try {
      const query: FactoryQueryMsg = { token: { asset_id: assetId } };
      
      console.log('[getTokenByAssetId] Querying factory:', TREX_CONTRACTS.factory);
      console.log('[getTokenByAssetId] Query:', JSON.stringify(query, null, 2));
      
      const response = await this.client.queryContractSmart(
        TREX_CONTRACTS.factory,
        query
      );
      
      console.log('[getTokenByAssetId] Raw response:', JSON.stringify(response, null, 2));
      
      // Handle both { data: TokenInfoFromFactory } and direct TokenInfoFromFactory responses
      const tokenData = response.data || response;
      
      console.log('[getTokenByAssetId] Token data:', JSON.stringify(tokenData, null, 2));
      
      if (!tokenData) {
        throw new Error(`No token found for asset ID ${assetId}`);
      }
      
      return tokenData as TokenInfoFromFactory;
    } catch (error) {
      console.error(`[getTokenByAssetId] Failed to get token by asset ID ${assetId}:`, error);
      throw error;
    }
  }

  /**
   * Get all tokens from factory
   */
  async getAllFactoryTokens(startAfter?: number, limit?: number): Promise<TokenInfoFromFactory[]> {
    // Return empty array if factory is not deployed/configured
    if (!TREX_CONTRACTS.factory || TREX_CONTRACTS.factory.trim() === '') {
      console.log('Factory contract not configured, returning empty token list');
      return [];
    }
    
    const query: FactoryQueryMsg = { 
      all_tokens: { 
        start_after: startAfter,
        limit: limit || 30 
      } 
    };
    const response: AllTokensResponse = await this.client.queryContractSmart(
      TREX_CONTRACTS.factory,
      query
    );
    return response.tokens;
  }

  /**
   * Get asset ID by token contract address
   */
  async getAssetIdByContract(contract: string): Promise<number> {
    if (!TREX_CONTRACTS.factory || TREX_CONTRACTS.factory.trim() === '') {
      throw new Error('Factory contract not configured. This deployment uses a single token architecture.');
    }
    const query: FactoryQueryMsg = { asset_id_by_contract: { contract } };
    const response: { data: number } = await this.client.queryContractSmart(
      TREX_CONTRACTS.factory,
      query
    );
    return response.data;
  }

  /**
   * Bind Identity Registry to IRS
   * Required for IRS linked_registries tracking
   * Must be called by IRS owner after token creation
   */
  async bindIdentityRegistryToIRS(
    irsAddress: string,
    irAddress: string
  ): Promise<any> {
    this.ensureSigner();
    
    const msg = {
      bind_identity_registry: {
        registry: irAddress
      }
    };
    
    return await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      irsAddress,
      msg,
      "auto"
    );
  }

  /**
   * Query IRS for linked registries
   * Returns array of all IR addresses bound to this IRS
   */
  async getLinkedRegistries(irsAddress: string): Promise<string[]> {
    const query = { linked_registries: {} };
    const response: { data: { registries: string[] } } = await this.client.queryContractSmart(
      irsAddress,
      query
    );
    return response.data.registries || [];
  }

  /**
   * Create a new asset token via factory
   */
  async createAssetToken(params: CreateAssetParams): Promise<{ assetId: number; tokenContract: string; txHash: string }> {
    this.ensureSigner();
    if (!TREX_CONTRACTS.factory || TREX_CONTRACTS.factory.trim() === '') {
      throw new Error('Factory contract not configured. This deployment uses a single token architecture. Use direct token minting instead.');
    }

    // Serialize metadata to JSON string
    const metadataString = JSON.stringify({
      name: params.name,
      type: params.type,
      location: params.location,
      underlyingValue: params.underlyingValue,
      currency: params.currency || 'USD',
      ...params.additionalMetadata,
    });

    const msg: FactoryExecuteMsg = {
      create_token: {
        reference_id: params.referenceId,
        name: params.name,
        symbol: params.referenceId.toUpperCase(),
        decimals: 6,
        description: params.description,
        legal_owner: params.legalOwner,
        metadata: metadataString,
        initial_supply: '0',
        initial_holder: this.walletAddress!,
      },
    };

    console.log('Creating asset token via factory:', JSON.stringify(msg, null, 2));

    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.factory,
      msg,
      'auto'
    );

    // Extract asset_id from events
    const createEvent = result.events.find((e) => e.type === 'wasm');
    const assetIdAttr = createEvent?.attributes.find((a) => a.key === 'asset_id');
    const contractAttr = createEvent?.attributes.find((a) => a.key === 'contract_address');

    return {
      assetId: assetIdAttr ? parseInt(assetIdAttr.value) : 0,
      tokenContract: contractAttr?.value || '',
      txHash: result.transactionHash,
    };
  }

  /**
   * Get token info for a specific token contract
   */
  async getTokenInfoForContract(tokenContract: string): Promise<TokenInfo> {
    const query: TokenQueryMsg = { token_info: {} };
    return await this.client.queryContractSmart(tokenContract, query);
  }

  /**
   * Get minting cap info for an asset
   * SECURITY: Returns cap, current supply, and available to mint
   */
  async getMintingCap(assetId: number): Promise<MintingCapResponse> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.contract_address) {
      throw new Error(`Token not found for asset ${assetId}`);
    }
    
    const query: TokenQueryMsg = { minting_cap: {} };
    return await this.client.queryContractSmart(tokenInfo.contract_address, query);
  }

  /**
   * Get the compliance hub config for an asset (bound token, module count, ...)
   */
  async getComplianceConfigForAsset(assetId: number): Promise<ComplianceConfigResponse> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.compliance) {
      throw new Error(`Compliance contract not found for asset ${assetId}`);
    }
    return await this.getComplianceConfigAt(tokenInfo.compliance);
  }

  /**
   * List the compliance modules registered for an asset's hub
   */
  async getComplianceModulesForAsset(assetId: number): Promise<ComplianceModulesResponse> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.compliance) {
      throw new Error(`Compliance contract not found for asset ${assetId}`);
    }
    return await this.getComplianceModulesAt(tokenInfo.compliance);
  }

  /**
   * Register a compliance module on an asset's hub
   */
  async addComplianceModuleForAsset(assetId: number, module: string, name: string): Promise<string> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.compliance) {
      throw new Error(`Compliance contract not found for asset ${assetId}`);
    }
    return await this.addComplianceModuleAt(tokenInfo.compliance, module, name);
  }

  /**
   * Unregister a compliance module from an asset's hub
   */
  async removeComplianceModuleForAsset(assetId: number, module: string): Promise<string> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.compliance) {
      throw new Error(`Compliance contract not found for asset ${assetId}`);
    }
    return await this.removeComplianceModuleAt(tokenInfo.compliance, module);
  }

  /**
   * Bind an asset's own token contract to its compliance hub, so the hub's
   * settlement callbacks can no longer be spoofed by an arbitrary sender.
   */
  async bindComplianceTokenForAsset(assetId: number): Promise<string> {
    const tokenInfo = await this.getTokenByAssetId(assetId);
    if (!tokenInfo || !tokenInfo.compliance || !tokenInfo.contract_address) {
      throw new Error(`Token/compliance contract not found for asset ${assetId}`);
    }
    return await this.setComplianceTokenAt(tokenInfo.compliance, tokenInfo.contract_address);
  }

  /**
   * Get balance for a specific token contract
   */
  async getBalanceForToken(tokenContract: string, address: string): Promise<string> {
    const query: TokenQueryMsg = { balance: { address } };
    return await this.client.queryContractSmart(tokenContract, query);
  }

  /**
   * Transfer tokens from a specific token contract
   */
  async transferFromToken(tokenContract: string, recipient: string, amount: string): Promise<string> {
    this.ensureSigner();

    const msg: TokenExecuteMsg = {
      transfer: { recipient, amount },
    };

    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      tokenContract,
      msg,
      'auto'
    );

    return result.transactionHash;
  }

  // ========================================
  // IDENTITY & COMPLIANCE QUERIES (PER ASSET)
  // ========================================

  /**
   * Get required claim topics for an asset
   */
  async getRequiredTopicsForAsset(assetId: number): Promise<RequiredTopicsResponse> {
    try {
      // Get token info to find CTR address
      const tokenInfo = await this.getTokenByAssetId(assetId);
      if (!tokenInfo || !tokenInfo.claim_topics_registry) {
        console.error(`Token info missing CTR address for asset ${assetId}`);
        return { topics: [] };
      }
      const query: CTRQueryMsg = { required_topics: {} };
      return await this.client.queryContractSmart(tokenInfo.claim_topics_registry, query);
    } catch (error) {
      console.error(`Failed to get required topics for asset ${assetId}:`, error);
      return { topics: [] };
    }
  }

  /**
   * Check if wallet is verified for a specific asset
   */
  async isVerifiedForAsset(assetId: number, wallet: string): Promise<IsVerifiedResponse> {
    try {
      // Get token info to find IR address
      const tokenInfo = await this.getTokenByAssetId(assetId);
      if (!tokenInfo || !tokenInfo.identity_registry) {
        console.error(`Token info missing IR address for asset ${assetId}`);
        return { verified: false, reason: 'Token configuration incomplete' };
      }
      const query: IRQueryMsg = { is_verified: { wallet } };
      return await this.client.queryContractSmart(tokenInfo.identity_registry, query);
    } catch (error) {
      console.error(`Failed to check verification for asset ${assetId}:`, error);
      return { verified: false, reason: 'Failed to query verification status' };
    }
  }

  /**
   * Get identity for wallet from asset's IR
   */
  async getIdentityForAsset(assetId: number, wallet: string): Promise<IdentityResponse> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      if (!tokenInfo || !tokenInfo.identity_registry) {
        console.error(`Token info missing IR address for asset ${assetId}`);
        return { wallet, identity_addr: undefined, country: undefined };
      }
      const query: IRQueryMsg = { identity: { wallet } };
      return await this.client.queryContractSmart(tokenInfo.identity_registry, query);
    } catch (error) {
      console.error(`Failed to get identity for asset ${assetId}:`, error);
      return { wallet, identity_addr: undefined, country: undefined };
    }
  }

  /**
   * Get all trusted issuers for an asset
   */
  async getTrustedIssuersForAsset(assetId: number): Promise<AllIssuersResponse> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      if (!tokenInfo || !tokenInfo.trusted_issuers_registry) {
        console.error(`Token info missing TIR address for asset ${assetId}`);
        return { issuers: [] };
      }
      const query: TIRQueryMsg = { all_issuers: {} };
      return await this.client.queryContractSmart(tokenInfo.trusted_issuers_registry, query);
    } catch (error) {
      console.error(`Failed to get trusted issuers for asset ${assetId}:`, error);
      return { issuers: [] };
    }
  }

  /**
   * Get roles for an asset token
   */
  async getRolesForAsset(assetId: number): Promise<{ owner: string; issuer: string; controller: string }> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      const query = { roles: {} };
      return await this.client.queryContractSmart(tokenInfo.contract_address, query);
    } catch (error) {
      console.error(`Failed to get roles for asset ${assetId}:`, error);
      throw error;
    }
  }

  /**
   * Check if transfer can proceed for an asset
   */
  async canTransferForAsset(
    assetId: number,
    from: string,
    to: string,
    amount: string
  ): Promise<CanTransferResponse> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      if (!tokenInfo || !tokenInfo.compliance) {
        console.error(`Token info missing compliance address for asset ${assetId}`);
        return { allowed: false, reason: 'Token configuration incomplete' };
      }
      const query: ComplianceQueryMsg = {
        can_transfer: {
          token: tokenInfo.contract_address,
          from,
          to,
          amount,
        },
      };
      return await this.client.queryContractSmart(tokenInfo.compliance, query);
    } catch (error) {
      console.error(`Failed to check transfer eligibility for asset ${assetId}:`, error);
      return { allowed: false, reason: 'Failed to query compliance' };
    }
  }

  /**
   * Mint tokens for a specific asset
   */
  async mintTokens(assetId: number, recipient: string, amount: string): Promise<string> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      return await this.mint(recipient, amount, tokenInfo.contract_address);
    } catch (error) {
      console.error(`Failed to mint tokens for asset ${assetId}:`, error);
      throw error;
    }
  }

  /**
   * Burn tokens for a specific asset
   */
  async burnTokens(assetId: number, amount: string): Promise<string> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      this.ensureSigner();
      const msg: TokenExecuteMsg = { burn: { amount } };
      const result = await (this.client as SigningCosmWasmClient).execute(
        this.walletAddress!,
        tokenInfo.contract_address,
        msg,
        'auto'
      );
      return result.transactionHash;
    } catch (error) {
      console.error(`Failed to burn tokens for asset ${assetId}:`, error);
      throw error;
    }
  }

  /**
   * Force burn tokens from any address for a specific asset (agent/issuer only)
   * Used for buybacks, redemptions, corporate actions, compliance enforcement
   */
  async forceBurnTokens(assetId: number, from: string, amount: string): Promise<string> {
    try {
      const tokenInfo = await this.getTokenByAssetId(assetId);
      return await this.forceBurn(from, amount, tokenInfo.contract_address);
    } catch (error) {
      console.error(`Failed to force burn tokens for asset ${assetId}:`, error);
      throw error;
    }
  }

  // ========================================
  // IRS (IDENTITY REGISTRY STORAGE) OPERATIONS
  // ========================================

  /**
   * Get identity from IRS (shared storage)
   */
  async getIdentityFromIRS(wallet: string): Promise<IdentityResponse> {
    if (!TREX_CONTRACTS.irs) {
      return { wallet, identity_addr: undefined, country: undefined };
    }
    
    try {
      const query: IRSQueryMsg = { stored_identity: { wallet } };
      console.log('[IRS Query] Querying IRS:', TREX_CONTRACTS.irs);
      console.log('[IRS Query] Query:', JSON.stringify(query));
      
      const result = await this.client.queryContractSmart(TREX_CONTRACTS.irs, query);
      console.log('[IRS Query] Raw Result:', JSON.stringify(result));
      
      // IRS returns { identity: "zig1...", country: 1 }
      if (result && result.identity) {
        console.log('[IRS Query] ✅ Found identity:', result.identity);
        return {
          wallet,
          identity_addr: result.identity,
          country: result.country,
        };
      }
      
      console.log('[IRS Query] ❌ No identity found for wallet');
      return { wallet, identity_addr: undefined, country: undefined };
    } catch (error: any) {
      console.error('[IRS Query] Error:', error.message || error);
      // If wallet not found in IRS, return undefined (not an error)
      return { wallet, identity_addr: undefined, country: undefined };
    }
  }

  /**
   * Register identity in IRS (issuer only)
   */
  async registerIdentityInIRS(
    wallet: string,
    identityAddr: string,
    country: number
  ): Promise<string> {
    this.ensureSigner();
    
    if (!TREX_CONTRACTS.irs) {
      throw new Error('Identity Registry Storage not configured');
    }

    const msg = {
      add_identity: {
        wallet,
        identity: identityAddr,
        country,
      },
    };

    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      TREX_CONTRACTS.irs,
      msg,
      'auto'
    );

    return result.transactionHash;
  }

  /**
   * Register identity in per-asset IR (for local overrides)
   */
  async registerIdentityInAssetIR(
    assetId: number,
    wallet: string,
    identityAddr: string,
    country?: string
  ): Promise<string> {
    this.ensureSigner();

    const tokenInfo = await this.getTokenByAssetId(assetId);
    const msg: IRExecuteMsg = {
      register_identity: {
        wallet,
        identity_addr: identityAddr,
        country,
      },
    };

    const result = await (this.client as SigningCosmWasmClient).execute(
      this.walletAddress!,
      tokenInfo.identity_registry,
      msg,
      'auto'
    );

    return result.transactionHash;
  }
}

// ========================================
// TYPE DEFINITIONS FOR ASSET MANAGEMENT
// ========================================

export interface AssetInfo {
  id: number;
  referenceId: string;
  description: string;
  legalOwner: string;
  metadata: AssetMetadata | null;
  totalTokenized: string;
}

export interface AssetMetadata {
  name: string;
  type: string;
  location: string;
  underlyingValue: number;
  currency: string;
  [key: string]: any;
}

interface AssetInfoResponse {
  asset_id: number;
  reference_id: string;
  description: string;
  legal_owner: string;
  metadata: string | null;
  total_tokenized: string;
}

export interface CreateAssetParams {
  referenceId: string;
  description: string;
  legalOwner: string;
  name: string;
  type: string;
  location: string;
  underlyingValue: number;
  currency?: string;
  additionalMetadata?: Record<string, any>;
}

export interface CreateAssetResult {
  assetId: number;
  txHash: string;
}

export interface IssueAssetResult {
  requestId: number;
  txHash: string;
}

export interface RequestRedemptionResult {
  requestId: number;
  txHash: string;
}

export interface RedemptionRequest {
  id: number;
  assetId: number;
  requester: string;
  amount: string;
  approved: boolean;
  reason?: string;
}

interface RedemptionRequestResponse {
  id: number;
  asset_id: number;
  requester: string;
  amount: string;
  approved: boolean;
  reason?: string;
}
