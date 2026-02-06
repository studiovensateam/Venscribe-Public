/**
 * SEC-001: Centralized fetch wrapper with authentication token management
 */

let API_BASE = "http://127.0.0.1:8009";

export function setBackendPort(port: number) {
    API_BASE = `http://127.0.0.1:${port}`;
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
        return "";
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

    const headers = new Headers(options.headers);
    headers.set("X-Venscribe-Token", token);

    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    return fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });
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
