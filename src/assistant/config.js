// The assistant runs on Gemini through Firebase AI Logic, which requires App Check, so it turns on
// once APP_CHECK_SITE_KEY is set in src/firebase.config.js. To switch it off anyway, build with
// VITE_ENABLE_ASSISTANT=false (a repository variable on GitHub).
import { APP_CHECK_SITE_KEY } from '../firebase.config.js';

export const ASSISTANT_ENABLED = import.meta.env.VITE_ENABLE_ASSISTANT !== 'false' && Boolean(APP_CHECK_SITE_KEY);
