### wasmd ###
FROM cosmwasm/wasmd:v0.18.0 as wasmd

### optimizer (aligned with docs/CLI) ###
FROM cosmwasm/optimizer:0.17.0 as optimizer

FROM gitpod/workspace-full:latest

COPY --from=wasmd /usr/bin/wasmd /usr/local/bin/wasmd
COPY --from=wasmd /opt/* /opt/

RUN sudo apt-get update \
    && sudo apt-get install -y jq \
    && sudo rm -rf /var/lib/apt/lists/*

RUN rustup update stable \
   && rustup target add wasm32-unknown-unknown
