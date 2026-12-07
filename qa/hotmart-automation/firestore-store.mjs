import {FieldValue} from 'firebase-admin/firestore';
import {firestoreStoreClass} from './firestore-store-core.mjs';
export const FirestoreStore = firestoreStoreClass(FieldValue);
