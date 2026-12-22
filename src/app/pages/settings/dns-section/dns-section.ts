import {Component, inject, OnInit, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MatSnackBar, MatSnackBarModule} from '@angular/material/snack-bar';
import {LoginService} from '../../../services/login-service';
import {errorMessage, SettingsService} from '../../../services/settings-service';
import {DnsCheckResult, DnsCredential, DnsDelegation, DnsProviderInfo, DnsZone} from '../../../services/settings.model';
import {AdminNotice} from '../admin-notice/admin-notice';

/** Splits typed server names on whitespace and commas, lower-cases them and drops duplicates and a trailing dot. */
export function parseNames(text: string): string[] {
    const seen = new Set<string>();
    for (const raw of text.split(/[\s,;]+/)) {
        const n = raw.trim().toLowerCase().replace(/\.$/, '');
        if (n) seen.add(n);
    }
    return Array.from(seen);
}

/**
 * Settings > DNS-01.
 *
 * The read side of settings_dns01.md, shown to every user of the client: which zones are set up, how each one proves
 * ownership (a DNS provider credential, or CNAME delegation), and, for delegation, the exact records to publish and
 * whether they are in place. A person chasing a failed renewal needs exactly this.
 *
 * Nothing secret is ever shown: a credential is listed by name and provider only (N2). "Check now" only reads public
 * DNS, so everyone may use it.
 *
 * There are no add, edit or remove buttons yet. The write endpoints wait on the audit log and rate limiting (see the
 * plan's checklist), and until they exist Certs.Solutions staff configure DNS (N9). The screen says so, rather than
 * offering buttons that do nothing.
 */
@Component({
    selector: 'app-dns-section',
    standalone: true,
    imports: [DatePipe, MatCardModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule, AdminNotice],
    templateUrl: './dns-section.html',
    styleUrl: './dns-section.scss',
})
export class DnsSection implements OnInit {
    private readonly login = inject(LoginService);
    private readonly settings = inject(SettingsService);
    private readonly snack = inject(MatSnackBar);

    readonly isAdmin = this.login.isAdmin;

    readonly loading = signal(true);
    readonly error = signal<string | null>(null);
    readonly zones = signal<DnsZone[]>([]);
    readonly credentials = signal<DnsCredential[]>([]);
    readonly delegations = signal<DnsDelegation[]>([]);
    private types: DnsProviderInfo[] = [];

    /** Check results by delegated zone. */
    readonly checks = signal<Record<string, DnsCheckResult[]>>({});
    readonly checking = signal<string | null>(null);

    /** Server names the user has asked about, by delegated zone, with the result of the last check for each. */
    readonly nameChecks = signal<Record<string, DnsCheckResult[] | undefined>>({});
    readonly checkingName = signal<string | null>(null);
    /** The text typed into each zone's "server name" box. */
    readonly nameInput = signal<Record<string, string | undefined>>({});
    readonly nameError = signal<Record<string, string | undefined>>({});

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.loading.set(true);
        this.error.set(null);
        let pending = 4;
        let failed = false;
        const done = () => {
            if (--pending === 0) this.loading.set(false);
        };
        const fail = (err: unknown) => {
            if (!failed) {
                failed = true;
                this.error.set(errorMessage(err, 'Could not load the DNS settings.'));
            }
            done();
        };
        this.settings.listDnsZones().subscribe({next: z => { this.zones.set(z); done(); }, error: fail});
        this.settings.listDnsCredentials().subscribe({next: c => { this.credentials.set(c); done(); }, error: fail});
        this.settings.listDnsDelegations().subscribe({next: d => { this.delegations.set(d); done(); }, error: fail});
        // Only used for friendly provider names; the screen works without it.
        this.settings.listDnsTypes().subscribe({next: t => { this.types = t; done(); }, error: () => done()});
    }

    /** The provider's display name, falling back to the raw type for one the UI does not know. */
    providerLabel(type?: string): string {
        if (!type) return '';
        return this.types.find(t => t.type === type)?.label ?? type;
    }

    get hasAnything(): boolean {
        return this.zones().length > 0 || this.credentials().length > 0;
    }

    checkNow(d: DnsDelegation): void {
        this.checking.set(d.zone);
        this.settings.checkDnsDelegation(d.zone).subscribe({
            next: r => {
                this.checking.set(null);
                this.checks.update(c => ({...c, [d.zone]: r}));
            },
            error: err => {
                this.checking.set(null);
                this.snack.open(errorMessage(err, 'The records could not be checked.'), 'Close',
                    {duration: 10000, panelClass: 'snack-error'});
            },
        });
    }

    resultFor(zone: string): DnsCheckResult | undefined {
        return this.checks()[zone]?.[0];
    }

    setNameInput(zone: string, value: string): void {
        this.nameInput.update(m => ({...m, [zone]: value}));
        this.nameError.update(m => ({...m, [zone]: ''}));
    }

    /**
     * Checks one or more server names inside a delegated zone, for example mescoring.denr.gov.ph. The record to publish
     * is per server name (_acme-challenge.<name>), not per zone, so this is the check that matches what a client
     * actually publishes. Names may be separated by spaces, commas or new lines.
     */
    checkNames(d: DnsDelegation): void {
        const names = parseNames(this.nameInput()[d.zone] ?? '');
        if (names.length === 0) {
            this.nameError.update(m => ({...m, [d.zone]: 'Enter a server name, for example server1.' + d.zone}));
            return;
        }
        const outside = names.find(n => n !== d.zone && !n.endsWith('.' + d.zone));
        if (outside) {
            this.nameError.update(m => ({...m, [d.zone]: `${outside} is not inside ${d.zone}.`}));
            return;
        }
        this.nameError.update(m => ({...m, [d.zone]: ''}));
        this.checkingName.set(d.zone);
        this.settings.checkDnsDelegation(d.zone, names).subscribe({
            next: r => {
                this.checkingName.set(null);
                this.nameChecks.update(c => ({...c, [d.zone]: r}));
            },
            error: err => {
                this.checkingName.set(null);
                this.snack.open(errorMessage(err, 'The records could not be checked.'), 'Close',
                    {duration: 10000, panelClass: 'snack-error'});
            },
        });
    }

    copy(text: string): void {
        navigator.clipboard?.writeText(text).then(
            () => this.snack.open('Copied.', undefined, {duration: 2000}),
            () => this.snack.open('Could not copy. Select the text and copy it by hand.', 'Close', {duration: 6000}),
        );
    }
}
