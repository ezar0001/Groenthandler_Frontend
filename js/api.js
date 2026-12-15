
const API_URL = 'http://localhost:8080/api';

async function apiRequest(path, options = {}) {
    const response = await fetch(API_URL + path, options);

    if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || `Serverfejl (${response.status}).`);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}
