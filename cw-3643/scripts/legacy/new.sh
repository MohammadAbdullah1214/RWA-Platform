#!/usr/bin/env bash

# Set the keyring backend
KEYRING="test"

# List of wallets with expected addresses
declare -A TARGET=(
  ["DEPLOYER"]="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
  ["AGENT"]="zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
  ["TOKEN_OWNER"]="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"
  ["ISSUER"]="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
  ["CONTROLLER"]="zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj"
  ["COMPLIANCE_ADMIN"]="zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63"
  ["CLAIM_ISSUER"]="zig18qzgqv26n2xf7teahyl6fk5rgt4che4num0xjr"
  ["VERIFIED_INVESTOR"]="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"
  ["UNVERIFIED_INVESTOR"]="zig1exqatgctkhw7pu9pyr8gqnttmsgcw5468tn6dn"
)

# Fetch existing keys
EXISTING=$(zigchaind keys list --keyring-backend $KEYRING | awk '{print $1}')

echo "🔍 Syncing keyring..."

for NAME in "${!TARGET[@]}"; do
  EXPECTED_ADDR="${TARGET[$NAME]}"
  FOUND=false

  echo
  echo "➡️  Checking wallet: $NAME (expected: $EXPECTED_ADDR)"

  # Look for a matching address in existing keys
  for E in $EXISTING; do
    ADDR=$(zigchaind keys show $E -a --keyring-backend $KEYRING 2>/dev/null)

    if [[ "$ADDR" == "$EXPECTED_ADDR" ]]; then
      FOUND=true

      if [[ "$E" == "$NAME" ]]; then
        echo "✔ Already present with correct name $NAME."
      else
        echo "⚠ Found address under different name: $E"
        echo "   🎯 Renaming $E → $NAME"

        # Export old mnemonic
        MNEMONIC=$(zigchaind keys export $E --keyring-backend $KEYRING --unsafe \
                    | jq -r '.mnemonic')
        if [ -z "$MNEMONIC" ]; then
          echo "❌ Failed to export mnemonic for $E"
          exit 1
        fi

        # Recover with new name
        echo "$MNEMONIC" | zigchaind keys add $NAME --recover --keyring-backend $KEYRING
        # Delete old
        zigchaind keys delete $E --keyring-backend $KEYRING --yes
      fi

      break
    fi
  done

  # If not found, ask for mnemonic
  if ! $FOUND; then
    read -rp "⚠ Wallet $NAME not found. Enter its mnemonic to import: " MN
    echo "$MN" | zigchaind keys add $NAME --recover --keyring-backend $KEYRING
  fi
done

echo
echo "🎉 Key sync complete!"
