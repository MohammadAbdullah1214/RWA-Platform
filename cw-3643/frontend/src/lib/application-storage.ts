/**
 * Application Storage - Investor Onboarding System
 * 
 * Manages the complete flow:
 * 1. Investor submits application to asset issuer
 * 2. Issuer reviews and creates OnChainID
 * 3. Issuer requests claims from claim issuers
 * 4. Claim issuers review and add claims
 * 5. Issuer registers investor in IRS
 * 6. Investor can trade tokens
 * 
 * In production, replace localStorage with secure backend API
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface InvestorApplication {
  // Identity
  id: string;
  walletAddress: string;
  
  // Asset Context
  assetId: number;
  assetName: string;
  assetIssuer: string; // Wallet address of asset issuer
  
  // Personal Information
  fullName: string;
  email: string;
  entityType: 'individual' | 'entity';
  country: string; // ISO country code
  jurisdiction: string;
  
  // Documentation
  documentType: 'passport' | 'drivers_license' | 'national_id' | 'ein' | 'other';
  documentNumber: string;
  dateOfBirth?: string; // For individuals
  incorporationDate?: string; // For entities
  
  // Accreditation
  isAccredited: boolean;
  accreditationType?: 'income' | 'net_worth' | 'entity' | 'professional';
  
  // Status Tracking
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  reviewedAt?: number;
  reviewedBy?: string; // Issuer wallet who reviewed
  rejectionReason?: string;
  
  // OnChain State
  onchainIdAddress?: string; // OnChainID contract address (created by investor OR issuer)
  onchainIdCreatedByInvestor?: boolean; // True if investor created it themselves
  registeredInIRS?: boolean; // Registered after claims complete
  
  // Terms
  termsAccepted: boolean;
  termsAcceptedAt: number;
  
  // Optional Notes
  notes?: string;
}

export interface ClaimRequest {
  // Identity
  id: string;
  
  // Context
  assetId: number;
  assetName: string;
  assetIssuer: string; // Wallet of issuer making request
  
  // Investor Details
  investorWallet: string;
  investorOnchainId: string;
  applicationId: string; // Link to original application
  
  // Claim Details
  claimTopic: number; // 1=KYC, 2=AML, 5=ABL, etc.
  claimTopicName: string;
  claimIssuer: string; // Wallet of claim issuer
  
  // Status
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: number;
  reviewedAt?: number;
  reviewedBy?: string; // Claim issuer wallet
  
  // OnChain Transaction
  claimTxHash?: string; // Transaction hash of claim addition
  
  // Rejection
  rejectionReason?: string;
  
  // Application Data (for claim issuer review)
  applicationData: InvestorApplication;
}

// ============================================================================
// STORAGE KEYS
// ============================================================================

const APPLICATIONS_KEY = 'investor_applications_v2';
const CLAIM_REQUESTS_KEY = 'claim_requests_v2';

// ============================================================================
// INVESTOR APPLICATION FUNCTIONS
// ============================================================================

/**
 * Get all investor applications
 */
export function getAllApplications(): InvestorApplication[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(APPLICATIONS_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

/**
 * Get applications for a specific wallet
 */
export function getApplicationsByWallet(wallet: string): InvestorApplication[] {
  return getAllApplications().filter(
    app => app.walletAddress.toLowerCase() === wallet.toLowerCase()
  );
}

/**
 * Get applications for a specific asset
 */
export function getApplicationsByAsset(assetId: number): InvestorApplication[] {
  return getAllApplications().filter(app => app.assetId === assetId);
}

/**
 * Get pending applications for an asset issuer to review
 */
export function getPendingApplicationsByIssuer(issuerWallet: string): InvestorApplication[] {
  return getAllApplications().filter(
    app => 
      app.assetIssuer.toLowerCase() === issuerWallet.toLowerCase() &&
      app.status === 'pending'
  );
}

/**
 * Get approved applications with OnChainID (ready for claim requests)
 */
export function getApprovedApplicationsWithOnchainId(
  assetId?: number
): InvestorApplication[] {
  let apps = getAllApplications().filter(
    app => app.status === 'approved' && app.onchainIdAddress
  );
  
  if (assetId !== undefined) {
    apps = apps.filter(app => app.assetId === assetId);
  }
  
  return apps;
}

/**
 * Get application by ID
 */
export function getApplicationById(id: string): InvestorApplication | null {
  const apps = getAllApplications();
  return apps.find(app => app.id === id) || null;
}

/**
 * Get application for specific wallet and asset
 */
export function getApplicationByWalletAndAsset(
  wallet: string,
  assetId: number
): InvestorApplication | null {
  const apps = getAllApplications();
  return apps.find(
    app =>
      app.walletAddress.toLowerCase() === wallet.toLowerCase() &&
      app.assetId === assetId
  ) || null;
}

/**
 * Submit a new investor application
 */
export function submitApplication(
  application: Omit<
    InvestorApplication,
    'id' | 'status' | 'submittedAt' | 'termsAcceptedAt'
  >
): InvestorApplication {
  const apps = getAllApplications();
  
  // Check if wallet already has application for this asset
  const existing = apps.find(
    app =>
      app.walletAddress.toLowerCase() === application.walletAddress.toLowerCase() &&
      app.assetId === application.assetId
  );
  
  if (existing) {
    if (existing.status === 'pending') {
      throw new Error('You already have a pending application for this asset');
    }
    if (existing.status === 'approved') {
      throw new Error('You already have an approved application for this asset');
    }
    // Can reapply if previously rejected
  }
  
  const newApp: InvestorApplication = {
    ...application,
    id: `app_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    status: 'pending',
    submittedAt: Date.now(),
    termsAcceptedAt: Date.now(),
  };
  
  apps.push(newApp);
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(apps));
  
  return newApp;
}

/**
 * Approve application and associate OnChainID
 * Called by asset issuer after creating OnChainID
 */
export function approveApplication(
  applicationId: string,
  onchainIdAddress: string,
  reviewerWallet: string
): InvestorApplication {
  const apps = getAllApplications();
  const app = apps.find(a => a.id === applicationId);
  
  if (!app) {
    throw new Error('Application not found');
  }
  
  if (app.status !== 'pending') {
    throw new Error('Application already reviewed');
  }
  
  app.status = 'approved';
  app.onchainIdAddress = onchainIdAddress;
  app.reviewedAt = Date.now();
  app.reviewedBy = reviewerWallet;
  app.registeredInIRS = false; // Will be set after claims are added
  
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(apps));
  
  return app;
}

/**
 * Reject an application
 */
export function rejectApplication(
  applicationId: string,
  reason: string,
  reviewerWallet: string
): InvestorApplication {
  const apps = getAllApplications();
  const app = apps.find(a => a.id === applicationId);
  
  if (!app) {
    throw new Error('Application not found');
  }
  
  if (app.status !== 'pending') {
    throw new Error('Application already reviewed');
  }
  
  app.status = 'rejected';
  app.rejectionReason = reason;
  app.reviewedAt = Date.now();
  app.reviewedBy = reviewerWallet;
  
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(apps));
  
  return app;
}

/**
 * Mark application as registered in IRS
 * Called by issuer after successfully registering investor
 */
export function markAsRegisteredInIRS(applicationId: string): void {
  const apps = getAllApplications();
  const app = apps.find(a => a.id === applicationId);
  
  if (!app) {
    throw new Error('Application not found');
  }
  
  if (app.status !== 'approved' || !app.onchainIdAddress) {
    throw new Error('Can only register approved applications with OnChainID');
  }
  
  app.registeredInIRS = true;
  
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(apps));
}

// ============================================================================
// CLAIM REQUEST FUNCTIONS
// ============================================================================

/**
 * Get all claim requests
 */
export function getAllClaimRequests(): ClaimRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(CLAIM_REQUESTS_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

/**
 * Get pending claim requests for a specific claim issuer
 */
export function getPendingClaimRequestsByIssuer(issuerWallet: string): ClaimRequest[] {
  return getAllClaimRequests().filter(
    req =>
      req.claimIssuer.toLowerCase() === issuerWallet.toLowerCase() &&
      req.status === 'pending'
  );
}

/**
 * Get claim requests for a specific application
 */
export function getClaimRequestsByApplication(applicationId: string): ClaimRequest[] {
  return getAllClaimRequests().filter(req => req.applicationId === applicationId);
}

/**
 * Get claim requests made by an asset issuer
 */
export function getClaimRequestsByAssetIssuer(issuerWallet: string): ClaimRequest[] {
  return getAllClaimRequests().filter(
    req => req.assetIssuer.toLowerCase() === issuerWallet.toLowerCase()
  );
}

/**
 * Create a new claim request
 * Called by asset issuer to request claim from claim issuer
 */
export function createClaimRequest(
  request: Omit<ClaimRequest, 'id' | 'status' | 'requestedAt'>
): ClaimRequest {
  const requests = getAllClaimRequests();
  
  // Check if identical request already exists
  const existing = requests.find(
    req =>
      req.investorOnchainId.toLowerCase() === request.investorOnchainId.toLowerCase() &&
      req.claimTopic === request.claimTopic &&
      req.claimIssuer.toLowerCase() === request.claimIssuer.toLowerCase() &&
      req.status === 'pending'
  );
  
  if (existing) {
    throw new Error('A pending request already exists for this claim');
  }
  
  const newRequest: ClaimRequest = {
    ...request,
    id: `claim_req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    status: 'pending',
    requestedAt: Date.now(),
  };
  
  requests.push(newRequest);
  localStorage.setItem(CLAIM_REQUESTS_KEY, JSON.stringify(requests));
  
  return newRequest;
}

/**
 * Approve claim request and record transaction
 * Called by claim issuer after adding claim on-chain
 */
export function approveClaimRequest(
  requestId: string,
  txHash: string,
  reviewerWallet: string
): ClaimRequest {
  const requests = getAllClaimRequests();
  const request = requests.find(r => r.id === requestId);
  
  if (!request) {
    throw new Error('Claim request not found');
  }
  
  if (request.status !== 'pending') {
    throw new Error('Claim request already reviewed');
  }
  
  request.status = 'approved';
  request.claimTxHash = txHash;
  request.reviewedAt = Date.now();
  request.reviewedBy = reviewerWallet;
  
  localStorage.setItem(CLAIM_REQUESTS_KEY, JSON.stringify(requests));
  
  return request;
}

/**
 * Reject claim request
 */
export function rejectClaimRequest(
  requestId: string,
  reason: string,
  reviewerWallet: string
): ClaimRequest {
  const requests = getAllClaimRequests();
  const request = requests.find(r => r.id === requestId);
  
  if (!request) {
    throw new Error('Claim request not found');
  }
  
  if (request.status !== 'pending') {
    throw new Error('Claim request already reviewed');
  }
  
  request.status = 'rejected';
  request.rejectionReason = reason;
  request.reviewedAt = Date.now();
  request.reviewedBy = reviewerWallet;
  
  localStorage.setItem(CLAIM_REQUESTS_KEY, JSON.stringify(requests));
  
  return request;
}

/**
 * Get claim request statistics for an investor
 */
export function getClaimRequestStats(applicationId: string): {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
} {
  const requests = getClaimRequestsByApplication(applicationId);
  
  return {
    total: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
  };
}

/**
 * Check if investor is ready for IRS registration
 * All required claims must be approved
 */
export function isReadyForIRSRegistration(
  applicationId: string,
  requiredTopics: number[]
): boolean {
  const requests = getClaimRequestsByApplication(applicationId);
  const approvedTopics = requests
    .filter(r => r.status === 'approved')
    .map(r => r.claimTopic);
  
  return requiredTopics.every(topic => approvedTopics.includes(topic));
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get claim topic name
 */
export function getClaimTopicName(topic: number): string {
  const topicNames: Record<number, string> = {
    1: 'KYC',
    2: 'AML',
    3: 'Accredited Investor',
    5: 'ABL',
    7: 'Credit Score',
  };
  return topicNames[topic] || `Topic ${topic}`;
}

/**
 * Get full investor status summary
 */
export function getInvestorStatus(
  wallet: string,
  assetId: number
): {
  hasApplication: boolean;
  application: InvestorApplication | null;
  hasOnchainId: boolean;
  claimRequests: ClaimRequest[];
  isRegisteredInIRS: boolean;
  canTrade: boolean;
} {
  const application = getApplicationByWalletAndAsset(wallet, assetId);
  const claimRequests = application
    ? getClaimRequestsByApplication(application.id)
    : [];
  
  return {
    hasApplication: !!application,
    application,
    hasOnchainId: !!(application?.onchainIdAddress),
    claimRequests,
    isRegisteredInIRS: application?.registeredInIRS || false,
    canTrade: application?.registeredInIRS || false,
  };
}

/**
 * Clear all data (for testing/development)
 */
export function clearAllData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(APPLICATIONS_KEY);
  localStorage.removeItem(CLAIM_REQUESTS_KEY);
}
