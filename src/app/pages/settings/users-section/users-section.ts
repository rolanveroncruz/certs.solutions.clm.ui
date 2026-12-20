import {Component, computed, effect, inject, OnInit, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {MatCardModule} from '@angular/material/card';
import {MatIconModule} from '@angular/material/icon';
import {MatButtonModule} from '@angular/material/button';
import {MatMenuModule} from '@angular/material/menu';
import {MatDialog} from '@angular/material/dialog';
import {MatProgressSpinnerModule} from '@angular/material/progress-spinner';
import {MatSnackBar, MatSnackBarModule} from '@angular/material/snack-bar';
import {LoginService} from '../../../services/login-service';
import {errorMessage, SettingsService} from '../../../services/settings-service';
import {displayUserName, ManagedUser} from '../../../services/settings.model';
import {AdminNotice} from '../admin-notice/admin-notice';
import {UserFormDialog, UserFormDialogData, UserFormDialogResult} from './user-form-dialog/user-form-dialog';
import {UserAccessDialog, UserAccessDialogData} from './user-access-dialog/user-access-dialog';

/**
 * Settings > Users.
 *
 * Admin: the client's users, with add, edit, deactivate/reactivate, "send reset email" and per-user certificate access.
 * Everyone else: only the names and emails of the administrators (U8), never the other users, and no actions.
 * The server enforces all of this; hiding the controls is a convenience.
 */
@Component({
    selector: 'app-users-section',
    standalone: true,
    imports: [
        DatePipe, MatCardModule, MatIconModule, MatButtonModule, MatMenuModule, MatProgressSpinnerModule,
        MatSnackBarModule, AdminNotice,
    ],
    templateUrl: './users-section.html',
    styleUrl: './users-section.scss',
})
export class UsersSection implements OnInit {
    private readonly login = inject(LoginService);
    private readonly settings = inject(SettingsService);
    private readonly dialog = inject(MatDialog);
    private readonly snack = inject(MatSnackBar);

    readonly isAdmin = this.login.isAdmin;
    readonly currentUserId = computed(() => this.login.currentUser().user_id);
    readonly admins = this.settings.admins;

    readonly users = signal<ManagedUser[]>([]);
    readonly loading = signal(false);
    readonly error = signal<string | null>(null);
    readonly busyId = signal<number | null>(null);

    readonly name = displayUserName;

    constructor() {
        // A demotion or promotion picked up from /me changes what this section shows, so load or drop data to match.
        effect(() => {
            if (this.isAdmin()) {
                this.loadUsers();
            } else {
                this.users.set([]);
                this.settings.loadAdmins().subscribe({error: () => this.settings.admins.set([])});
            }
        });
    }

    ngOnInit(): void {
        // The effect does the loading; the role may still be refreshed from /me by the Settings shell.
    }

    loadUsers(): void {
        this.loading.set(true);
        this.error.set(null);
        this.settings.listUsers().subscribe({
            next: u => {
                this.users.set(u);
                this.loading.set(false);
            },
            error: err => {
                this.loading.set(false);
                this.error.set(errorMessage(err, 'Could not load users.'));
            },
        });
    }

    add(): void {
        this.openForm({currentUserId: this.currentUserId()});
    }

    edit(user: ManagedUser): void {
        this.openForm({user, currentUserId: this.currentUserId()});
    }

    private openForm(data: UserFormDialogData): void {
        this.dialog.open<UserFormDialog, UserFormDialogData, UserFormDialogResult>(UserFormDialog, {
            width: '460px', maxWidth: '95vw', data,
        }).afterClosed().subscribe(result => {
            if (!result) return;
            if (result.invite) {
                // The user exists even when the email could not be sent; tell the admin what to do next.
                this.notify(result.invite.email_sent
                    ? `Invitation sent to ${result.invite.user.email}.`
                    : (result.invite.message ?? 'The user was created, but no email was sent.'), !result.invite.email_sent);
            } else {
                this.notify('User saved.');
            }
            this.loadUsers();
            // Editing oneself may have changed the role.
            if (result.updated?.id === this.currentUserId()) this.login.refreshProfileQuietly();
        });
    }

    access(user: ManagedUser): void {
        this.dialog.open<UserAccessDialog, UserAccessDialogData, boolean>(UserAccessDialog, {
            width: '520px', maxWidth: '95vw', data: {user},
        }).afterClosed().subscribe(saved => {
            if (saved) this.notify('Certificate access saved.');
        });
    }

    deactivate(user: ManagedUser): void {
        this.act(user, this.settings.deactivateUser(user.id), 'User deactivated. Their sessions end on their next request.');
    }

    reactivate(user: ManagedUser): void {
        this.act(user, this.settings.reactivateUser(user.id), 'User reactivated.');
    }

    sendReset(user: ManagedUser): void {
        this.busyId.set(user.id);
        this.settings.sendReset(user.id).subscribe({
            next: r => {
                this.busyId.set(null);
                this.notify(r.message || 'A reset email has been sent.');
            },
            error: err => {
                this.busyId.set(null);
                this.notify(errorMessage(err, 'The reset email could not be sent.'), true);
            },
        });
    }

    private act(user: ManagedUser, call: ReturnType<SettingsService['deactivateUser']>, done: string): void {
        this.busyId.set(user.id);
        call.subscribe({
            next: () => {
                this.busyId.set(null);
                this.notify(done);
                this.loadUsers();
                if (user.id === this.currentUserId()) this.login.refreshProfileQuietly();
            },
            error: err => {
                this.busyId.set(null);
                this.notify(errorMessage(err, 'The change could not be saved.'), true);
            },
        });
    }

    private notify(message: string, isError = false): void {
        this.snack.open(message, 'Close', {duration: isError ? 10000 : 5000, panelClass: isError ? 'snack-error' : undefined});
    }
}
