import lekarz from '../assets/apps/lekarz.svg';
import pacjent from '../assets/apps/pacjent.svg';
import placowka from '../assets/apps/placowka.svg';

/**
 * Ikony trzech aplikacji w interfejsie — przez bundler, więc działają też w podglądzie bez serwera. Manifesty PWA i
 * favicon korzystają z kopii w web/public/apps/ (scripts/icons.ts).
 */
export const APP_ICON: Record<'pacjent' | 'placowka' | 'lekarz', string> = { pacjent, placowka, lekarz };
