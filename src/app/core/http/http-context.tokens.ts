import { HttpContextToken } from '@angular/common/http';

/**
 * Set to true on requests that want to handle error presentation inline
 * instead of triggering the global error snackbar.
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
