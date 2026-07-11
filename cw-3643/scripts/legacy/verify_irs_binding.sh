#!/bin/bash
# Verification script for IRS Binding functionality
# This script checks that the IRS binding is working correctly

set -e

# Load environment variables
if [ -f "deployment_addresses_new.env" ]; then
    source deployment_addresses_new.env
elif [ -f "WORKING_DEPLOYMENT_FINAL.env" ]; then
    source WORKING_DEPLOYMENT_FINAL.env
else
    echo "❌ No deployment environment file found"
    exit 1
fi

NODE="https://rpc-testnet.zig.network:443"

echo "=================================================="
echo "IRS BINDING VERIFICATION"
echo "=================================================="
echo ""

# Query IRS for linked registries
echo "📋 Querying IRS for linked registries..."
echo "IRS Address: $IDENTITY_REGISTRY_STORAGE"
echo ""

LINKED_REGISTRIES=$(zigchaind query wasm contract-state smart "$IDENTITY_REGISTRY_STORAGE" \
    '{"linked_registries":{}}' \
    --node "$NODE" -o json 2>/dev/null || echo "{}")

echo "Result:"
echo "$LINKED_REGISTRIES" | jq '.'
echo ""

# Count linked registries
REGISTRY_COUNT=$(echo "$LINKED_REGISTRIES" | jq '.data.registries | length' 2>/dev/null || echo "0")

echo "=================================================="
echo "Summary:"
echo "  Total Linked Registries: $REGISTRY_COUNT"
echo "=================================================="
echo ""

# List each registry
if [ "$REGISTRY_COUNT" -gt 0 ]; then
    echo "Linked Identity Registries:"
    echo "$LINKED_REGISTRIES" | jq -r '.data.registries[]' | while read -r registry; do
        echo "  ✅ $registry"
        
        # Try to get asset token info for this IR
        ASSET_INFO=$(zigchaind query wasm contract-state smart "$registry" \
            '{"asset_token":{}}' \
            --node "$NODE" -o json 2>/dev/null || echo "{}")
        
        ASSET_TOKEN=$(echo "$ASSET_INFO" | jq -r '.data' 2>/dev/null || echo "unknown")
        if [ "$ASSET_TOKEN" != "unknown" ] && [ "$ASSET_TOKEN" != "null" ]; then
            # Get token info
            TOKEN_INFO=$(zigchaind query wasm contract-state smart "$ASSET_TOKEN" \
                '{"token_info":{}}' \
                --node "$NODE" -o json 2>/dev/null || echo "{}")
            
            TOKEN_NAME=$(echo "$TOKEN_INFO" | jq -r '.data.name' 2>/dev/null || echo "Unknown")
            TOKEN_SYMBOL=$(echo "$TOKEN_INFO" | jq -r '.data.symbol' 2>/dev/null || echo "???")
            
            echo "     └─ Token: $TOKEN_NAME ($TOKEN_SYMBOL)"
            echo "     └─ Address: $ASSET_TOKEN"
        fi
        echo ""
    done
else
    echo "⚠️  No registries linked to IRS yet"
    echo ""
    echo "Expected registries after frontend token creation:"
    echo "  - Asset 1 IR (from deployment script)"
    echo "  - Asset 2 IR (from deployment script)"
    echo "  - Any IRs from frontend-created tokens"
fi

echo ""
echo "=================================================="
echo "To verify frontend IRS binding:"
echo "  1. Open Owner Dashboard"
echo "  2. Create a new token"
echo "  3. Run this script again"
echo "  4. Check that registry count increased"
echo "=================================================="
