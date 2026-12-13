const backendUrl = "http://localhost:8080/api/connection";

// Tilføjer styling til "Ny vare"-mærkatet (US10)
const style = document.createElement("style");
style.textContent = `
  .badge-new {
    background-color: #fef3c7;
    color: #b45309;
    font-size: 12px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    margin-left: 8px;
  }
`;
document.head.appendChild(style);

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

// US10: Viser fakturalinjer med "Ny vare"-mærkat og "N/A" ved nye varer
function renderInvoiceLines(invoiceLines) {
    const tbody = document.getElementById("invoice-lines-body");
    if (!tbody) return;

    tbody.innerHTML = "";

    invoiceLines.forEach(line => {
        const isNew = line.newProduct || line.isNewProduct;
        const productName = line.product ? line.product.name : line.productName;

        const badgeHtml = isNew ? `<span class="badge-new">Ny vare</span>` : "";
        const priceChangeHtml = isNew ? "N/A" : (line.priceChangeText || "0 kr. (0 %)");

        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${productName} ${badgeHtml}</td>
            <td>${line.quantity} ${line.unit || ""}</td>
            <td>${line.unitPrice} kr.</td>
            <td>${priceChangeHtml}</td>
        `;
        tbody.appendChild(row);
    });
}

connectToBackend();