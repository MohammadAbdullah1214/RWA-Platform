# Testing Backend APIs with Postman

## 🔐 **Authentication Setup**

Your backend uses JWT (JSON Web Token) authentication. Here's how to test protected endpoints:

**Base URL:** `http://localhost:4000`

---

## **Step 1: Register a User**

### **Endpoint:** `POST http://localhost:4000/auth/register`

### **Headers:**

```
Content-Type: application/json
```

### **Body (JSON):**

```json
{
  "email": "test@example.com",
  "password": "password123",
  "walletAddress": "zig13k3pret0r679dfmthwmpe9ht6hr6xvgckf6y",
  "requestedRole": "INVESTOR"
}
```

### **Response:**

```json
{
  "user": {
    "id": "uuid-here",
    "email": "test@example.com",
    "role": "INVESTOR",
    "walletAddress": "zig13k3pret0r679dfmthwmpe9ht6hr6xvgckf6y"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

## **Step 2: Login (Get JWT Token)**

### **Endpoint:** `POST http://localhost:4000/auth/login`

### **Headers:**

```
Content-Type: application/json
```

### **Body (JSON):**

```json
{
  "email": "test@example.com",
  "password": "password123"
}
```

### **Response:**

```json
{
  "user": {
    "id": "uuid-here",
    "email": "test@example.com",
    "role": "INVESTOR"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**⚠️ IMPORTANT:** Copy the `accessToken` value!

---

## **Step 3: Use JWT Token in Protected Endpoints**

### **Authorization Header Format:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Format:** `Bearer <your-access-token>`

### **Example: Get Current User**

**Endpoint:** `GET http://localhost:4000/auth/me`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**

```json
{
  "id": "uuid-here",
  "email": "test@example.com",
  "role": "INVESTOR",
  "walletAddress": "zig13k3pret0r679dfmthwmpe9ht6hr6xvgckf6y"
}
```

---

## **📋 Postman Collection Setup**

### **Quick Setup:**

1. **Create a new request**
2. **Set URL:** `http://localhost:4000/auth/login`
3. **Set method:** `POST`
4. **Add Headers:** `Content-Type: application/json`
5. **Add Body (raw JSON):**
   ```json
   {
     "email": "test@example.com",
     "password": "password123"
   }
   ```
6. **Send request**
7. **Copy the `accessToken` from response**
8. **For protected endpoints, add header:**
   ```
   Authorization: Bearer <paste-token-here>
   ```

---

## **🧪 Testing Protected Endpoints**

### **Example 1: Get KYC Applications**

**Endpoint:** `GET http://localhost:4000/kyc/applications`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Query Parameters (optional):**

- `status`: `PENDING` | `APPROVED` | `REJECTED`
- `limit`: `50`
- `offset`: `0`

---

### **Example 2: Submit KYC Application**

**Endpoint:** `POST http://localhost:4000/kyc/applications`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Body (JSON):**

```json
{
  "walletAddress": "zig13k3pret0r679dfmthwmpe9ht6hr6xvgckf6y",
  "fullName": "John Doe",
  "email": "john@example.com",
  "dateOfBirth": "1990-01-01",
  "nationality": "US",
  "country": "US",
  "address": "123 Main St, New York, NY 10001",
  "documentType": "PASSPORT",
  "documentNumber": "ABC123456",
  "documentIssueDate": "2020-01-01",
  "documentExpiryDate": "2030-01-01"
}
```

---

### **Example 3: Approve KYC Application**

**Endpoint:** `POST http://localhost:4000/kyc/applications/:id/approve`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Body (JSON):**

```json
{
  "reviewedBy": "zig1kycprovider...",
  "onchainIdAddress": "zig1onchainid...",
  "reviewNotes": "Documents verified successfully"
}
```

---

## **📝 Complete API Endpoints Reference**

### **Auth Endpoints (No Token Required):**

- `POST /auth/register` - Create account
- `POST /auth/login` - Get JWT token
- `POST /auth/refresh` - Refresh token

### **Protected Endpoints (Token Required):**

#### **Auth:**

- `GET /auth/me` - Get current user

#### **KYC Applications:**

- `GET /kyc/applications` - List all applications
- `POST /kyc/applications` - Submit new application
- `GET /kyc/applications/:id` - Get specific application
- `GET /kyc/applications/wallet/:walletAddress` - Get by wallet
- `POST /kyc/applications/:id/approve` - Approve application
- `POST /kyc/applications/:id/reject` - Reject application
- `PATCH /kyc/applications/:id` - Update application
- `POST /kyc/applications/:id/onchain-id` - Mark OnchainID created
- `GET /kyc/applications/stats/summary` - Get statistics

#### **Assets:**

- `GET /assets` - List all assets
- `POST /assets` - Create asset
- `GET /assets/:id` - Get asset
- `PATCH /assets/:id` - Update asset
- `DELETE /assets/:id` - Delete asset

#### **Issuance Requests:**

- `GET /tokens/:tokenAddress/issuance-requests` - List by token
- `POST /tokens/:tokenAddress/issuance-requests` - Create request
- `GET /tokens/:tokenAddress/issuance-requests/:id` - Get request
- `POST /tokens/:tokenAddress/issuance-requests/:id/approve` - Approve
- `POST /tokens/:tokenAddress/issuance-requests/:id/reject` - Reject
- `GET /users/:wallet/issuance-requests` - List by user

#### **Redemption Requests:**

- `GET /redemption-requests` - List all
- `POST /redemption-requests` - Create request
- `GET /redemption-requests/:id` - Get request
- `PATCH /redemption-requests/:id` - Update request

#### **Compliance:**

- `GET /compliance-rules` - List rules
- `POST /compliance-rules` - Create rule
- `GET /compliance-rules/:id` - Get rule
- `PATCH /compliance-rules/:id` - Update rule
- `DELETE /compliance-rules/:id` - Delete rule

#### **Activity Logs:**

- `GET /activity-logs` - List all logs
- `POST /activity-logs` - Create log
- `GET /activity-logs/:id` - Get log

#### **Identity Snapshots:**

- `GET /identity-snapshots` - List snapshots
- `POST /identity-snapshots` - Create snapshot
- `GET /identity-snapshots/:id` - Get snapshot

#### **Users:**

- `GET /users` - List all users
- `GET /users/:id` - Get user
- `PATCH /users/:id` - Update user
- `DELETE /users/:id` - Delete user

---

## **❌ Common Errors**

### **1. 401 Unauthorized**

```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

**Fix:** Add `Authorization: Bearer <token>` header

### **2. 403 Forbidden**

```json
{
  "statusCode": 403,
  "message": "Forbidden resource"
}
```

**Fix:** User doesn't have required role

### **3. Token Expired**

```json
{
  "statusCode": 401,
  "message": "jwt expired"
}
```

**Fix:** Use refresh token endpoint

---

## **🔄 Token Refresh**

**Endpoint:** `POST http://localhost:4000/auth/refresh`

**Body:**

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

## **✅ Quick Reference**

**Base URL:** `http://localhost:4000`

**Auth Header:** `Authorization: Bearer <token>`

**No /api prefix needed!**

Happy testing! 🎉
