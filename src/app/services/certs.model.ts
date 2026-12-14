export interface AcquireCertRequest {
    agent_id: string;
    domain_name: string;
    /** EAB chosen from GET /api/v1/eab-options; the CA and validation level are derived from it server-side. */
    eab_id: string;
    organization?: string;
    organizational_units?: string[];
    country?: string;
    province?: string;
    locality?: string;
    dns_names?: string[];
    renewal_configuration_id?: string | null;
}

export interface AcquireCertResponse {
    status: 'queued';
    message: string;
    command_id: string;
}

/**
 * Reissue an existing certificate with a new key via the CA's reissue API (POST /api/v1/certs/reissue).
 * Subject and SANs are inherited from the original certificate. The new certificate is installed on `agent_id` only.
 */
export interface ReissueCertRequest {
    certificate_id: string;
    agent_id: string;
}

/** Same shape as the acquire response, so the same progress banner can be used. */
export type ReissueCertResponse = AcquireCertResponse;
