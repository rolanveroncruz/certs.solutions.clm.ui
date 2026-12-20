import {Role} from './login-service';

/** GET /api/v1/admins: the only thing a non-admin may learn about another user. */
export interface AdminContact {
    name: string;
    email: string;
}

/** GET /api/v1/users (admin only). Never contains a password, token or link. */
export interface ManagedUser {
    id: number;
    email: string;
    first_name?: string;
    last_name?: string;
    role: Role;
    active: boolean;
    created_at: string;
    deactivated_at?: string;
}

export interface InviteUserRequest {
    email: string;
    first_name: string;
    last_name: string;
    role: Role;
}

/** The answer to POST /api/v1/users. The invitation link itself is never returned. */
export interface InviteUserResponse {
    user: ManagedUser;
    email_sent: boolean;
    message?: string;
}

export interface UpdateUserRequest {
    first_name?: string;
    last_name?: string;
    role?: Role;
}

/** GET /api/v1/eabs (admin only). Never contains a key or secret. */
export interface ManagedEab {
    eab_id: string;
    name: string;
    provider_name: string;
    validation_level: string;
    created_at?: string;
}

export interface EabAccess {
    eab_ids: string[];
}

export function displayUserName(u: {first_name?: string; last_name?: string; email: string}): string {
    return `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() || u.email;
}

// ---- DNS-01 (GET /api/v1/dns/...). Nothing here is a secret: credentials are listed by name and type only.

/** One input of a provider's credential form, from GET /dns/types. */
export interface DnsFieldInfo {
    name: string;
    label: string;
    secret: boolean;
    required: boolean;
    multiline?: boolean;
    help?: string;
}

export interface DnsProviderInfo {
    type: string;
    label: string;
    /** False for the types only Certs.Solutions staff configure for now (self-hosted servers). */
    client_self_service: boolean;
    least_privilege: string;
    fields: DnsFieldInfo[];
}

export interface DnsCredential {
    id: string;
    name: string;
    provider_type: string;
    zone_count: number;
    created_at: string;
}

export type DnsMethod = 'credential' | 'delegation';

export interface DnsZone {
    id: string;
    zone: string;
    method: DnsMethod;
    credential_name?: string;
    provider_type?: string;
    covers: string[];
    delegation_target?: string;
}

export interface DnsRecord {
    name: string;
    record: string;
    target: string;
}

export interface DnsDelegation {
    id: string;
    zone: string;
    created_at: string;
    /** False when this server has no delegation zone, so no record can be derived. */
    enabled: boolean;
    records: DnsRecord[];
}

export interface DnsCheckResult {
    name: string;
    record: string;
    target: string;
    ok: boolean;
    detail: string;
}

export interface DnsHealth {
    zones: number;
    credentials: number;
    delegations: number;
    configured: boolean;
}
