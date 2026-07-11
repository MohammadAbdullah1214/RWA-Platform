#!/bin/bash

# Production-Grade OnchainID Security Validation Test Suite
# Tests the security enhancements added to prevent unauthorized claim additions

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Contract addresses from deployment
TIR_ADDRESS="zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at"
NEW_CODE_ID="1588"
OLD_CODE_ID="1566"

# Wallets
TRUSTED_ISSUER_WALLET="mynewwallet"  # zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92
TRUSTED_ISSUER_ADDR="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
UNAUTHORIZED_WALLET="mywallet"  # zig1emmn3urg5xzugyah0pcqg96sfw0qwpctmz6cyj
UNAUTHORIZED_ADDR="zig1emmn3urg5xzugyah0pcqg96sfw0qwpctmz6cyj"

# RPC endpoint
RPC_NODE="https://public-zigchain-testnet-rpc.numia.xyz/"

# Test result tracking
TEST_RESULTS_FILE="/tmp/onchainid_test_results.json"

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[PASS]${NC} $1"
    ((PASSED_TESTS++))
}

log_error() {
    echo -e "${RED}[FAIL]${NC} $1"
    ((FAILED_TESTS++))
}

log_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_test_start() {
    ((TOTAL_TESTS++))
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}TEST $TOTAL_TESTS: $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

# Initialize test results file
init_test_results() {
    cat > "$TEST_RESULTS_FILE" <<EOF
{
  "test_suite": "OnchainID Security Validation",
  "timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")",
  "environment": {
    "network": "zig-test-2",
    "new_code_id": "$NEW_CODE_ID",
    "old_code_id": "$OLD_CODE_ID",
    "tir_address": "$TIR_ADDRESS"
  },
  "tests": []
}
EOF
}

# Add test result to JSON
add_test_result() {
    local test_name="$1"
    local status="$2"
    local message="$3"
    local details="$4"
    
    python3 - <<EOF
import json
with open("$TEST_RESULTS_FILE", "r") as f:
    data = json.load(f)
data["tests"].append({
    "name": "$test_name",
    "status": "$status",
    "message": "$message",
    "details": "$details"
})
with open("$TEST_RESULTS_FILE", "w") as f:
    json.dump(data, f, indent=2)
EOF
}

# Test 1: Deploy new OnchainID with TIR address
test_deploy_new_onchainid_with_tir() {
    log_test_start "Deploy OnchainID with TIR Integration"
    
    local instantiate_msg="{\"owner\":\"$UNAUTHORIZED_ADDR\",\"trusted_issuers\":\"$TIR_ADDRESS\"}"
    
    log_info "Instantiating new OnchainID with code $NEW_CODE_ID..."
    log_info "Owner: $UNAUTHORIZED_ADDR"
    log_info "TIR: $TIR_ADDRESS"
    
    local tx_result=$(zigchaind tx wasm instantiate "$NEW_CODE_ID" "$instantiate_msg" \
        --from "$UNAUTHORIZED_WALLET" \
        --label "test-onchainid-with-tir-$(date +%s)" \
        --admin "$UNAUTHORIZED_ADDR" \
        --chain-id zig-test-2 \
        --gas auto \
        --gas-adjustment 1.3 \
        --gas-prices 0.025uzig \
        --node "$RPC_NODE" \
        -y --output json 2>&1)
    
    local tx_hash=$(echo "$tx_result" | jq -r '.txhash // empty')
    
    if [ -z "$tx_hash" ]; then
        log_error "Failed to instantiate OnchainID with TIR"
        add_test_result "deploy_with_tir" "FAILED" "Instantiation failed" "$tx_result"
        return 1
    fi
    
    sleep 6
    
    local contract_addr=$(zigchaind query tx "$tx_hash" --node "$RPC_NODE" --output json 2>/dev/null | \
        jq -r '.logs[0].events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
    
    if [ -z "$contract_addr" ]; then
        log_error "Failed to get contract address from transaction"
        add_test_result "deploy_with_tir" "FAILED" "Could not retrieve contract address" "$tx_hash"
        return 1
    fi
    
    log_success "OnchainID deployed with TIR: $contract_addr"
    add_test_result "deploy_with_tir" "PASSED" "Successfully deployed OnchainID with TIR integration" "$contract_addr"
    
    echo "$contract_addr" > /tmp/new_onchainid_address.txt
}

# Test 2: Deploy old OnchainID without TIR (backward compatibility)
test_deploy_old_onchainid_without_tir() {
    log_test_start "Deploy OnchainID WITHOUT TIR (Backward Compatibility)"
    
    local instantiate_msg="{\"owner\":\"$UNAUTHORIZED_ADDR\"}"
    
    log_info "Instantiating old OnchainID with code $OLD_CODE_ID..."
    log_info "Owner: $UNAUTHORIZED_ADDR"
    log_info "TIR: NONE (testing backward compatibility)"
    
    local tx_result=$(zigchaind tx wasm instantiate "$OLD_CODE_ID" "$instantiate_msg" \
        --from "$UNAUTHORIZED_WALLET" \
        --label "test-onchainid-no-tir-$(date +%s)" \
        --admin "$UNAUTHORIZED_ADDR" \
        --chain-id zig-test-2 \
        --gas auto \
        --gas-adjustment 1.3 \
        --gas-prices 0.025uzig \
        --node "$RPC_NODE" \
        -y --output json 2>&1)
    
    local tx_hash=$(echo "$tx_result" | jq -r '.txhash // empty')
    
    if [ -z "$tx_hash" ]; then
        log_error "Failed to instantiate old OnchainID"
        add_test_result "deploy_without_tir" "FAILED" "Instantiation failed" "$tx_result"
        return 1
    fi
    
    sleep 6
    
    local contract_addr=$(zigchaind query tx "$tx_hash" --node "$RPC_NODE" --output json 2>/dev/null | \
        jq -r '.logs[0].events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
    
    if [ -z "$contract_addr" ]; then
        log_error "Failed to get contract address"
        add_test_result "deploy_without_tir" "FAILED" "Could not retrieve contract address" "$tx_hash"
        return 1
    fi
    
    log_success "Old OnchainID deployed (no TIR): $contract_addr"
    add_test_result "deploy_without_tir" "PASSED" "Backward compatibility maintained" "$contract_addr"
    
    echo "$contract_addr" > /tmp/old_onchainid_address.txt
}

# Test 3: Unauthorized wallet attempts to add claim (should FAIL)
test_unauthorized_claim_addition() {
    log_test_start "Unauthorized Claim Addition (Security Test)"
    
    local contract_addr=$(cat /tmp/new_onchainid_address.txt)
    
    if [ -z "$contract_addr" ]; then
        log_warning "Skipping: No contract address from previous test"
        add_test_result "unauthorized_claim" "SKIPPED" "No contract available" ""
        return 0
    fi
    
    local add_claim_msg="{\"add_claim\":{\"topic\":3,\"issuer\":\"$UNAUTHORIZED_ADDR\",\"data\":\"fake_claim_data\"}}"
    
    log_info "Attempting to add claim as unauthorized issuer..."
    log_info "Contract: $contract_addr"
    log_info "Issuer (self): $UNAUTHORIZED_ADDR"
    log_info "Expected: REJECTION (Unauthorized error)"
    
    local tx_result=$(zigchaind tx wasm execute "$contract_addr" "$add_claim_msg" \
        --from "$UNAUTHORIZED_WALLET" \
        --chain-id zig-test-2 \
        --gas auto \
        --gas-adjustment 1.3 \
        --gas-prices 0.025uzig \
        --node "$RPC_NODE" \
        -y --output json 2>&1)
    
    local raw_log=$(echo "$tx_result" | jq -r '.raw_log // empty')
    
    if echo "$raw_log" | grep -qi "unauthorized"; then
        log_success "✓ Unauthorized claim addition was correctly REJECTED"
        add_test_result "unauthorized_claim" "PASSED" "Security fix working: Unauthorized claim rejected" "$raw_log"
    else
        log_error "✗ Security vulnerability: Unauthorized claim was ACCEPTED"
        add_test_result "unauthorized_claim" "FAILED" "Unauthorized claim was accepted" "$raw_log"
    fi
}

# Test 4: Trusted issuer adds claim (should SUCCEED)
test_trusted_issuer_claim_addition() {
    log_test_start "Trusted Issuer Claim Addition (Positive Test)"
    
    local contract_addr=$(cat /tmp/new_onchainid_address.txt)
    
    if [ -z "$contract_addr" ]; then
        log_warning "Skipping: No contract address"
        add_test_result "trusted_issuer_claim" "SKIPPED" "No contract available" ""
        return 0
    fi
    
    local add_claim_msg="{\"add_claim\":{\"topic\":2,\"issuer\":\"$TRUSTED_ISSUER_ADDR\",\"data\":\"valid_claim_data\"}}"
    
    log_info "Adding claim as trusted issuer..."
    log_info "Contract: $contract_addr"
    log_info "Issuer: $TRUSTED_ISSUER_ADDR (authorized for topic 2)"
    log_info "Expected: SUCCESS"
    
    local tx_result=$(zigchaind tx wasm execute "$contract_addr" "$add_claim_msg" \
        --from "$TRUSTED_ISSUER_WALLET" \
        --chain-id zig-test-2 \
        --gas auto \
        --gas-adjustment 1.3 \
        --gas-prices 0.025uzig \
        --node "$RPC_NODE" \
        -y --output json 2>&1)
    
    local code=$(echo "$tx_result" | jq -r '.code // 99')
    
    if [ "$code" == "0" ]; then
        log_success "✓ Trusted issuer successfully added claim"
        add_test_result "trusted_issuer_claim" "PASSED" "Trusted issuer claim accepted" "code: 0"
    else
        local raw_log=$(echo "$tx_result" | jq -r '.raw_log // empty')
        log_error "✗ Trusted issuer claim was rejected"
        add_test_result "trusted_issuer_claim" "FAILED" "Trusted issuer claim rejected unexpectedly" "$raw_log"
    fi
}

# Test 5: Owner adds claim (self-service, should SUCCEED)
test_owner_self_service_claim() {
    log_test_start "Owner Self-Service Claim Addition"
    
    local contract_addr=$(cat /tmp/new_onchainid_address.txt)
    
    if [ -z "$contract_addr" ]; then
        log_warning "Skipping: No contract address"
        add_test_result "owner_claim" "SKIPPED" "No contract available" ""
        return 0
    fi
    
    local add_claim_msg="{\"add_claim\":{\"topic\":1,\"issuer\":\"$UNAUTHORIZED_ADDR\",\"data\":\"self_service_claim\"}}"
    
    log_info "Owner adding claim to own OnchainID..."
    log_info "Contract: $contract_addr"
    log_info "Owner/Issuer: $UNAUTHORIZED_ADDR"
    log_info "Expected: SUCCESS (self-service allowed)"
    
    local tx_result=$(zigchaind tx wasm execute "$contract_addr" "$add_claim_msg" \
        --from "$UNAUTHORIZED_WALLET" \
        --chain-id zig-test-2 \
        --gas auto \
        --gas-adjustment 1.3 \
        --gas-prices 0.025uzig \
        --node "$RPC_NODE" \
        -y --output json 2>&1)
    
    local code=$(echo "$tx_result" | jq -r '.code // 99')
    
    if [ "$code" == "0" ]; then
        log_success "✓ Owner successfully added claim (self-service)"
        add_test_result "owner_claim" "PASSED" "Owner self-service working correctly" "code: 0"
    else
        local raw_log=$(echo "$tx_result" | jq -r '.raw_log // empty')
        log_error "✗ Owner claim addition failed"
        add_test_result "owner_claim" "FAILED" "Owner could not add claim" "$raw_log"
    fi
}

# Test 6: Query claims to verify state
test_query_claims() {
    log_test_start "Query Claims Verification"
    
    local contract_addr=$(cat /tmp/new_onchainid_address.txt)
    
    if [ -z "$contract_addr" ]; then
        log_warning "Skipping: No contract address"
        add_test_result "query_claims" "SKIPPED" "No contract available" ""
        return 0
    fi
    
    log_info "Querying all claims from contract..."
    
    local claims_query="{\"get_claims_by_identity\":{}}"
    local query_result=$(zigchaind query wasm contract-state smart "$contract_addr" "$claims_query" \
        --node "$RPC_NODE" --output json 2>/dev/null)
    
    local claims_count=$(echo "$query_result" | jq '.data | length')
    
    log_info "Found $claims_count claims in contract"
    echo "$query_result" | jq '.data' || echo "No claims found"
    
    add_test_result "query_claims" "INFO" "Queried $claims_count claims" "$(echo "$query_result" | jq -c '.data')"
}

# Generate final report
generate_report() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}                  TEST SUITE SUMMARY                          ${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "Total Tests:    $TOTAL_TESTS"
    echo -e "${GREEN}Passed:         $PASSED_TESTS${NC}"
    echo -e "${RED}Failed:         $FAILED_TESTS${NC}"
    
    local success_rate=0
    if [ "$TOTAL_TESTS" -gt 0 ]; then
        success_rate=$((PASSED_TESTS * 100 / TOTAL_TESTS))
    fi
    
    echo -e "Success Rate:   ${success_rate}%"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    
    # Update final summary in JSON
    python3 - <<EOF
import json
with open("$TEST_RESULTS_FILE", "r") as f:
    data = json.load(f)
data["summary"] = {
    "total": $TOTAL_TESTS,
    "passed": $PASSED_TESTS,
    "failed": $FAILED_TESTS,
    "success_rate": "$success_rate%"
}
with open("$TEST_RESULTS_FILE", "w") as f:
    json.dump(data, f, indent=2)
print(f"\nDetailed results saved to: $TEST_RESULTS_FILE")
EOF
    
    if [ "$FAILED_TESTS" -gt 0 ]; then
        echo -e "\n${RED}⚠ SOME TESTS FAILED - Review results above${NC}"
        return 1
    else
        echo -e "\n${GREEN}✓ ALL TESTS PASSED${NC}"
        return 0
    fi
}

# Main execution
main() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║    OnchainID Security Validation Test Suite                  ║"
    echo "║    Testing TIR Integration & Unauthorized Claim Prevention   ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    init_test_results
    
    # Run all tests
    test_deploy_new_onchainid_with_tir
    test_deploy_old_onchainid_without_tir
    test_unauthorized_claim_addition
    test_trusted_issuer_claim_addition
    test_owner_self_service_claim
    test_query_claims
    
    # Generate final report
    generate_report
}

# Run main function
main "$@"
