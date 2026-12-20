import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {LoginService} from './login-service';

/**
 * Keeps signed-out visitors out of /main. The API would answer 401 anyway; this sends them to the login page
 * instead of showing a broken screen. There is no admin-only guard: Settings is open to every user, and the
 * server refuses changes from non-admins.
 */
export const signedInGuard: CanActivateFn = () => {
    const login = inject(LoginService);
    const router = inject(Router);
    return login.isLoggedIn() ? true : router.createUrlTree(['/login']);
};
