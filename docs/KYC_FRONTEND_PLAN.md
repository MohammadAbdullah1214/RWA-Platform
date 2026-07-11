# KYC System - Frontend Implementation Plan

## ✅ What Exists:

- `/identity` page with KYC form ✅
- `KycApplicationForm` component ✅
- Uses localStorage currently

## 🔨 What to Build:

### **1. Update Existing Form to Use Backend API**

**File:** `frontend/src/lib/api/kyc.ts` (NEW)

```typescript
// API client for KYC applications
export async function submitKycApplication(data: CreateKycApplicationDto) {
  const response = await fetch("/api/kyc/applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return response.json();
}

export async function getKycApplicationByWallet(wallet: string) {
  const response = await fetch(`/api/kyc/applications/wallet/${wallet}`);
  return response.json();
}
```

**Update:** `frontend/src/components/identity/kyc-application-form.tsx`

- Replace localStorage with API calls
- Add proper error handling
- Show loading states

---

### **2. Build KYC Provider Dashboard** ⭐ PRIORITY

**Page:** `frontend/src/app/kyc-provider/page.tsx` (NEW)

**Features:**

- Statistics cards (pending, approved, rejected)
- Pending applications table
- Quick approve/reject actions
- Search and filter

**Components:**

- `<KycProviderDashboard />` - Main layout
- `<ApplicationsTable />` - Data table
- `<StatisticsCards />` - Stats display
- `<QuickActions />` - Approve/reject buttons

---

### **3. Build Application Review Page** ⭐ CRITICAL

**Page:** `frontend/src/app/kyc-provider/review/[id]/page.tsx` (NEW)

**Features:**

- View applicant details
- View uploaded documents
- **Check if OnchainID exists** ⭐
- **Create OnchainID button** (if doesn't exist) ⭐
- Add KYC claim (topic: 1)
- Register in Identity Registry
- Approve/Reject buttons

**Workflow:**

```typescript
async function approveApplication(applicationId: string) {
  // 1. Check if OnchainID exists
  const hasOnchainId = await checkOnchainId(applicantWallet);

  // 2. If NO OnchainID, create it
  let onchainIdAddress;
  if (!hasOnchainId) {
    onchainIdAddress = await createOnchainId(applicantWallet);
  }

  // 3. Add KYC claim
  await addClaim(onchainIdAddress, topic: 1, data, uri);

  // 4. Register in Identity Registry
  await registerIdentity(applicantWallet, onchainIdAddress);

  // 5. Update application status
  await approveKycApplication(applicationId, {
    reviewedBy: kycProviderWallet,
    onchainIdAddress,
  });

  // 6. Show success message
  toast.success("Application approved! OnchainID created and claims added.");
}
```

**Components:**

- `<ApplicationDetails />` - Show applicant info
- `<DocumentViewer />` - View uploaded docs
- `<OnchainIdSection />` - OnchainID status + create button
- `<ApprovalActions />` - Approve/reject buttons

---

### **4. Build IR Admin Panel**

**Page:** `frontend/src/app/admin/identities/page.tsx` (NEW)

**Features:**

- Manual identity registration
- Create OnchainID for any wallet
- Manage TIR (Trusted Issuers Registry)
- Manage CTR (Claim Topics Registry)
- Emergency access

---

## 🎯 Implementation Order:

### **Phase 1: Update Existing Form** (1 hour)

1. Create API client (`lib/api/kyc.ts`)
2. Update `KycApplicationForm` to use API
3. Update `/identity` page to fetch from API

### **Phase 2: KYC Provider Dashboard** (3 hours) ⭐ START HERE

1. Create `/kyc-provider/page.tsx`
2. Build `ApplicationsTable` component
3. Build `StatisticsCards` component
4. Add filtering and search

### **Phase 3: Application Review Page** (4 hours) ⭐ CRITICAL

1. Create `/kyc-provider/review/[id]/page.tsx`
2. Build `ApplicationDetails` component
3. Build `OnchainIdSection` with create button
4. Implement approval workflow with OnchainID creation
5. Add contract integration

### **Phase 4: IR Admin Panel** (2 hours)

1. Create `/admin/identities/page.tsx`
2. Build manual registration form
3. Add TIR/CTR management

---

## 📋 Contract Integration Points:

### **OnchainID Creation:**

```typescript
// 1. Instantiate OnchainID contract
const onchainIdAddress = await trexClient.instantiateOnchainId({
  owner: applicantWallet,
  label: `OnchainID-${applicantWallet.slice(0, 8)}`,
});

// 2. Add KYC claim
await trexClient.addClaim({
  onchainIdAddress,
  topic: 1, // KYC
  scheme: 1,
  issuer: kycProviderWallet,
  signature: "0x...",
  data: "0x...",
  uri: "",
});

// 3. Register in Identity Registry
await trexClient.registerIdentity({
  wallet: applicantWallet,
  identityAddress: onchainIdAddress,
  country: applicantCountry,
});
```

---

## 🚀 Ready to Build!

**Next Action:** Build `/kyc-provider` dashboard page

This is the most critical piece because:

1. KYC providers need to see pending applications
2. They need to review and approve
3. They need to create OnchainID for investors
4. This unblocks the entire verification workflow

**Should I start building the KYC provider dashboard now?** 🎯
