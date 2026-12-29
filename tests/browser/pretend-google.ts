// Loaded in the server before the app: what Techie asks Google is answered without leaving the computer.
import { fetchWithPretendGoogle } from '../google.ts';

globalThis.fetch = fetchWithPretendGoogle(globalThis.fetch);
