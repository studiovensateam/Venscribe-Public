/**
 * SEC-001: Centralized fetch wrapper with authentication token management
 */

const DEFAULT_PORT = 8009;
// HAR-004 FIX: Do NOT trust localStorage for initial port. It causes "Zombie Port" issues (e.g. 8010 vs 8009).
// Always default to 8009 (Dev) and let App.tsx/Rust upgrade us to the correct random port if needed.
let API_BASE = `http://127.0.0.1:${DEFAULT_PORT}`;

export function setBackendPort(port: number) {
    // IGNORE 8010 if we see it, as it's likely a zombie port in Dev Mode
    if (port === 8010) {
        console.warn(`[API] Ignored attempt to set backend port to 8010 (Zombie Port Protection)`);
        return;
    }

    console.log(`[API] Switching backend port to ${port}`);
    API_BASE = `http://127.0.0.1:${port}`;
    // We can still save it for debugging, but we won't read it on init
    localStorage.setItem('verba_backend_port', String(port));
}

export function getApiBase() {
    return API_BASE;
}

/**
 * Fetches the health status of the backend, including the secure handshake
 */
export async function getHealth(): Promise<any> {
    try {
        const res = await fetch(`${API_BASE}/health`);
        if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
        return await res.json();
    } catch (e) {
        console.error("Health fetch error:", e);
        return null;
    }
}

let cachedToken: string = "";
let tokenPromise: Promise<string> | null = null;

/**
 * Fetches and caches the API token from the backend health endpoint.
 * Retries up to 3 times if the initial fetch fails.
 */
async function getToken(retries = 3): Promise<string> {
    if (cachedToken) return cachedToken;

    // Prevent multiple simultaneous token fetches
    if (tokenPromise) return tokenPromise;

    tokenPromise = (async (): Promise<string> => {
        for (let i = 0; i < retries; i++) {
            try {
                const res = await fetch(`${API_BASE}/health`);
                if (!res.ok) throw new Error(`Status: ${res.status}`);

                const data = await res.json();
                cachedToken = data.token || "";

                if (cachedToken) {
                    return cachedToken;
                }
            } catch (e) {
                console.error(`[API] Token fetch attempt ${i + 1} failed:`, e);
                if (i < retries - 1) {
                    await new Promise(r => setTimeout(r, 1000 * (i + 1))); // Exponential backoff
                }
            }
        }
        console.warn("[API] Health check failed, falling back to static dev token");
        return "venscribe_dev_secret";
    })().finally(() => {
        tokenPromise = null;
    });

    return tokenPromise;
}

/**
 * Authenticated fetch wrapper that automatically includes the API token
 */
export async function apiFetch(
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = await getToken();
    console.log("[apiFetch] Using Token:", token); // DEBUG

    // Use plain object for headers to avoid iteration issues
    const headers: Record<string, string> = {
        ...(options.headers as Record<string, string>),
        "X-Venscribe-Token": token
    };

    if (options.body && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    console.log("[apiFetch] Headers:", headers); // DEBUG

    try {
        const res = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            mode: 'cors', // Explicitly set CORS mode
            headers
        });

        if (!res.ok) {
            console.error(`[apiFetch] Request to ${endpoint} failed with status: ${res.status} ${res.statusText}`);
            try {
                const text = await res.text();
                console.error(`[apiFetch] Response body:`, text);
            } catch (e) { /* ignore */ }
        }

        return res;
    } catch (e) {
        console.error(`[apiFetch] Network/Fetch Error for ${endpoint}:`, e);
        throw e;
    }
}

/**
 * Convenience method for GET requests
 */
export async function apiGet(endpoint: string): Promise<any> {
    const res = await apiFetch(endpoint);
    if (!res.ok) {
        throw new Error(`GET ${endpoint} failed with status: ${res.status}`);
    }
    return res.json();
}

/**
 * Convenience method for POST requests
 */
export async function apiPost(endpoint: string, body?: any): Promise<any> {
    const res = await apiFetch(endpoint, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
        throw new Error(`POST ${endpoint} failed with status: ${res.status}`);
    }
    return res.json();
}

/**
 * Convenience method for DELETE requests
 */
export async function apiDelete(endpoint: string): Promise<any> {
    const res = await apiFetch(endpoint, { method: "DELETE" });
    if (!res.ok) {
        throw new Error(`DELETE ${endpoint} failed with status: ${res.status}`);
    }
    return res.json();
}

export { API_BASE };
