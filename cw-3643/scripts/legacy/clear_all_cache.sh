#!/bin/bash

# ==============================================================================
# CLEAR ALL CACHED DATA - Frontend and Browser
# ==============================================================================
# This script clears ALL cached data to ensure fresh contract addresses are used
# ==============================================================================

set -e

cd /home/muneeb/Desktop/NewFolder/my_first_cw/frontend

echo "=========================================="
echo "CLEARING ALL CACHED DATA"
echo "=========================================="
echo ""

# Step 1: Kill all running Next.js processes
echo "Step 1: Stopping all dev servers..."
pkill -9 -f "node.*next" 2>/dev/null || true
lsof -ti:3000 2>/dev/null | xargs kill -9 2>/dev/null || true
sleep 2
echo "✓ All processes stopped"
echo ""

# Step 2: Clear Next.js build cache
echo "Step 2: Clearing Next.js caches..."
rm -rf .next
rm -rf node_modules/.cache
rm -rf .turbo
echo "✓ Build caches cleared"
echo ""

# Step 3: Verify environment variables
echo "Step 3: Verifying .env.local..."
echo ""
echo "Current contract addresses:"
grep "NEXT_PUBLIC_TREX" .env.local | head -6
echo ""

# Step 4: Start fresh dev server
echo "Step 4: Starting fresh dev server..."
echo ""
npm run dev &
DEV_PID=$!

echo "Dev server PID: $DEV_PID"
echo ""
echo "=========================================="
echo "✓ CLEAN START COMPLETE"
echo "=========================================="
echo ""
echo "🌐 Open: http://localhost:3000"
echo ""
echo "🚨 CRITICAL NEXT STEP:"
echo "   Open http://localhost:3000 in your browser"
echo "   Press F12 (DevTools) → Console tab"
echo "   Run: localStorage.clear(); sessionStorage.clear();"
echo "   Press Ctrl+Shift+R (hard refresh)"
echo ""
echo "You should now see EMPTY state:"
echo "  - No tokens"
echo "  - No balances"  
echo "  - No identities"
echo "  - Fresh, clean dashboard"
echo ""
echo "Press Ctrl+C to stop the dev server when done"
