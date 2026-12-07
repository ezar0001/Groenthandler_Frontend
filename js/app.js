const backendUrl = "http://localhost:8080/api/connection";

async function connectToBackend() {
    try {
        const response = await fetch(backendUrl);

        if (!response.ok) {
            throw new Error("HTTP-fejl: " + response.status);
        }

        const message = await response.text();

        document.getElementById("status").textContent = message;

    } catch (error) {
        document.getElementById("status").textContent =
            "Kunne ikke forbinde til backend";

        console.error(error);
    }
}

connectToBackend();
