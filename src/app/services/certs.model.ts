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
