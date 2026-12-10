import { workerWithQaAdapters } from '../worker-integration.mjs';
import { firebaseAdapters } from './firebase-session.mjs';

export default workerWithQaAdapters(firebaseAdapters);
