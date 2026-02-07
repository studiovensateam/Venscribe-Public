
const API_BASE = "http://127.0.0.1:8009";

async function getToken() {
    console.log("Fetching token from", `${API_BASE}/health`);
    try {
        const res = await fetch(`${API_BASE}/health`);
        if (!res.ok) throw new Error(`Status: ${res.status}`);
        const data = await res.json();
        console.log("Health response:", data);
        return data.token || "venscribe_dev_secret";
    } catch (e) {
        console.error("Token fetch failed:", e.message);
        return "venscribe_dev_secret";
    }
}

async function testApi() {
    const token = await getToken();
    console.log("Using Token:", token);

    const headers = {
        "X-Venscribe-Token": token,
        "Content-Type": "application/json"
    };
    console.log("Headers:", headers);

    try {
        const res = await fetch(`${API_BASE}/models`, { headers });
        console.log("Response Status:", res.status);
        if (res.ok) {
            const data = await res.json();
            console.log("Models:", data.map(m => m.id));
        } else {
            console.log("Response Text:", await res.text());
        }
    } catch (e) {
        console.error("API call failed:", e);
    }
}

testApi();
