import { createApi } from './index';
import { firestoreStore } from './firestore-store';

/**
 * The app-wide API instance, backed by Firestore.
 *
 * Kept out of ./index.ts so unit tests can import createApi without loading
 * the Firebase SDK.
 */
export const api = createApi({ store: firestoreStore });
