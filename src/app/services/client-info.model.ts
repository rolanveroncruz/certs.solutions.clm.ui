// Mirrors the JSON returned by GET /api/v1/client (server/http_server/client_info.go).

export interface ClientPartner {
    id: string;
    short_name: string;
    long_name: string;
}

export interface ClientAddress {
    address: string | null;
    address_line_2: string | null;
    city: string | null;
    state_province: string | null;
    postal: string | null;
    country: string | null;
}

export interface ClientUsage {
    agent_count: number;
    domain_count: number;
    user_count: number;
}

export interface ClientBusinessInfo {
    ca_used: string | null;
    est_num_certs: number | null;
    est_num_sans: number | null;
    domain_qty: number | null;
    sans_qty: number | null;
}

export interface ClientInfo {
    id: number;
    name: string;
    account_number: string;
    account_type: string;
    status: string;
    enabled: boolean | null;
    email_address: string | null;
    office_phone: string | null;
    address: ClientAddress;
    start_date: string;
    end_date: string;
    actual_start_date: string | null;
    created_at: string;
    max_agents: number | null;
    max_domains: number | null;
    usage: ClientUsage;
    partner: ClientPartner;
    business_info: ClientBusinessInfo | null;
}
