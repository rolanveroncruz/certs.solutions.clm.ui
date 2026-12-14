import {Component, computed, inject, OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {ClientInfoService} from '../../services/client-info-service';

@Component({
    selector: 'app-subscriber-info',
    standalone: true,
    imports: [
        CommonModule,
        MatCardModule,
        MatIconModule,
        MatButtonModule,
        MatProgressSpinnerModule,
    ],
    templateUrl: './subscriber-info-component.html',
    styleUrls: ['./subscriber-info-component.scss'],
})
export class SubscriberInfoComponent implements OnInit {
    private readonly clientInfoService = inject(ClientInfoService);

    readonly info = this.clientInfoService.clientInfo;
    readonly loading = this.clientInfoService.loading;
    readonly error = this.clientInfoService.error;

    /** The address lines that are filled in, in postal order. Empty when no address is on file. */
    readonly addressLines = computed(() => {
        const a = this.info()?.address;
        if (!a) return [];
        const cityLine = [a.city, a.state_province, a.postal].filter(Boolean).join(', ');
        return [a.address, a.address_line_2, cityLine, a.country].filter((l): l is string => !!l);
    });

    ngOnInit(): void {
        // Normally already loaded at login; load here after a page refresh.
        if (!this.info() && !this.loading()) {
            this.clientInfoService.refresh();
        }
    }

    reload(): void {
        this.clientInfoService.refresh();
    }

    /** Usage as "used / limit", or just "used" when the client has no limit. */
    usageText(used: number, max: number | null): string {
        return max === null ? `${used}` : `${used} / ${max}`;
    }
}
