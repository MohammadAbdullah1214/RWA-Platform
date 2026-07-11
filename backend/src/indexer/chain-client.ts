type SmartQueryResponse<T> = T | { data?: T };
type TxSearchResponse = {
  txs?: Array<{
    body?: {
      messages?: Array<{
        "@type"?: string;
        contract?: string;
        msg?: string;
        sender?: string;
      }>;
    };
  }>;
  tx_responses?: Array<{
    height?: string;
    txhash?: string;
    logs?: Array<{
      events?: Array<{
        type: string;
        attributes: Array<{ key: string; value: string }>;
      }>;
    }>;
  }>;
  pagination?: {
    next_key?: string | null;
  };
};

export class ChainClient {
  private baseUrl: string;
  private requestTimeoutMs: number;

  constructor(restEndpoint: string, requestTimeoutMs = 15_000) {
    this.baseUrl = restEndpoint.replace(/\/+$/, "");
    this.requestTimeoutMs = requestTimeoutMs;
  }

  async querySmart<T>(contract: string, query: Record<string, unknown>): Promise<T> {
    const encoded = Buffer.from(JSON.stringify(query)).toString("base64");
    const url = `${this.baseUrl}/cosmwasm/wasm/v1/contract/${contract}/smart/${encoded}`;
    const json = await this.fetchJson<SmartQueryResponse<T>>(
      url,
      "Smart query"
    );
    return (json as { data?: T }).data ?? (json as T);
  }

  async queryTxsByContract(
    contract: string,
    limit: number,
    pageKey?: string | null
  ): Promise<TxSearchResponse> {
    const params = new URLSearchParams();
    params.append("events", `wasm._contract_address='${contract}'`);
    params.append("pagination.limit", `${limit}`);
    if (pageKey) {
      params.append("pagination.key", pageKey);
    }
    const url = `${this.baseUrl}/cosmos/tx/v1beta1/txs?${params.toString()}`;
    return this.fetchJson<TxSearchResponse>(url, "Tx search");
  }

  private async fetchJson<T>(url: string, label: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
    let response: Response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch (error: any) {
      const reason =
        error?.name === "AbortError"
          ? `timed out after ${this.requestTimeoutMs}ms`
          : error?.message || error;
      throw new Error(`${label} fetch failed: ${url} (${reason})`);
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`${label} failed ${response.status}: ${text}`);
    }

    return (await response.json()) as T;
  }
}
