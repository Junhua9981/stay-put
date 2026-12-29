import { stayPut } from './index';

// <script src=".../auto.js" data-surface="#game" data-debug></script>
const data = (document.currentScript as HTMLScriptElement | null)?.dataset ?? {};
const guard = stayPut({ surface: data.surface || undefined, debug: 'debug' in data });
Object.assign(window, { stayPut, stayPutGuard: guard });
