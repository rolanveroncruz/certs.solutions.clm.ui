import {HttpErrorResponse, HttpInterceptorFn} from '@angular/common/http';
import {inject} from '@angular/core';
import {Router} from '@angular/router';
import {catchError, throwError} from 'rxjs';
import {environment} from '../../environments/environment';
import {LoginService} from './login-service';
import {ClientInfoService} from './client-info-service';

/** Endpoints where a 401 means "wrong input", not "your session ended". */
const PUBLIC_PATHS = ['/auth/login', '/auth/forgot-password', '/reset-token/'];

function isPublic(url: string): boolean {
    return PUBLIC_PATHS.some(p => url.includes(p)) || /\/users\/[^/]+\/cpwd$/.test(url);
}

/**
 * One place for what every API call needs and for what the server may answer (admin_ui.md, "How the role reaches the UI").
 *
 * - Adds the bearer token to calls to the CLM API when the service did not already set one.
 * - 401 on an authenticated call: the session is over (the user was deactivated, the client was disabled, the token
 *   expired or the password changed). Sign out and go to the login page.
 * - 403 on an authenticated call: the user tried something only an administrator may do, most likely because they were
 *   demoted. Re-read the role from the server so the admin controls disappear; the calling screen shows the message.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const login = inject(LoginService);
    const router = inject(Router);
    const clientInfo = inject(ClientInfoService);

    const isApi = req.url.startsWith(environment.apiBaseUrl);
    const token = login.token();
    if (isApi && token && !req.headers.has('Authorization') && !isPublic(req.url)) {
        req = req.clone({setHeaders: {Authorization: `Bearer ${token}`}});
    }

    return next(req).pipe(
        catchError((err: unknown) => {
            if (isApi && err instanceof HttpErrorResponse && !isPublic(req.url) && req.headers.has('Authorization')) {
                if (err.status === 401 && login.isLoggedIn()) {
                    login.expireSession();
                    clientInfo.clear();
                    router.navigateByUrl('/login', {state: {notice: 'Your session has ended. Please sign in again.'}}).then();
                } else if (err.status === 403 && login.isLoggedIn() && !req.url.endsWith('/me')) {
                    login.refreshProfileQuietly();
                }
            }
            return throwError(() => err);
        }),
    );
};
