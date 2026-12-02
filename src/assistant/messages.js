import { friendlyError } from '../lib/errors.js';

const CHAT_MESSAGES = {
  'chat/app-check': "The assistant couldn't verify this site (App Check). Check the App Check setup in the Firebase console.",
  'chat/not-enabled': 'The assistant is not turned on for this project yet. Enable Firebase AI Logic in the Firebase console.',
  'chat/rate-limited': "The assistant is busy right now. Wait a minute and try again.",
  'chat/timeout': 'The assistant took too long to answer.',
  'chat/unavailable': "The assistant isn't available right now.",
  'chat/upstream': 'The assistant ran into a problem partway through.',
};

// Chat-specific wording first, then the app's usual messages (offline, permission denied, and so on).
export const chatError = (error) => CHAT_MESSAGES[error?.code] || friendlyError(error);
