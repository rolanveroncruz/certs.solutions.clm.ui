// Mirrors the JSON returned by GET /api/v1/client (server/http_server/client_info.go).

export interface ClientUsage {
    agent_count: number;
    domain_count: number;
    user_count: number;
}

export interface ClientInfo {
    id: number;
    name: string;
    account_number: string;
    account_type: string;
    status: string;
    enabled: boolean | null;
    email_address: string | null;
    start_date: string;
    end_date: string;
    actual_start_date: string | null;
    created_at: string;
    max_agents: number | null;
    max_domains: number | null;
    usage: ClientUsage;
}
