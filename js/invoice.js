
const invoiceRows = document.querySelector('#lines');
const invoiceFilters = document.querySelectorAll('#result button[data-filter]');

const editButton = document.querySelector('#edit-invoice');
const saveButton = document.querySelector('#save-invoice');
const cancelButton = document.querySelector('#cancel-edit');
const editFeedback = document.querySelector('#edit-feedback');

let currentInvoice = null;

function renderInvoice(invoice) {
    currentInvoice = invoice;

    document.querySelector('#invoice-title').textContent = `Faktura #${invoice.invoiceNumber}`;

    document.querySelector('#details').textContent = `${invoice.supplierName} · ${invoice.invoiceDate}`;

    invoiceRows.replaceChildren();

    for (const line of invoice.invoiceLines) {
        const row = invoiceRows.insertRow();

        row.dataset.priceStatus = line.priceStatus;

        row.insertCell().textContent = line.productNumber ?? 'Ikke aflæst';

        const link = document.createElement('a');
        link.href = `#product-${line.productId}`;
        link.textContent = line.productName;
        link.className = 'product-link';

        row.insertCell().append(link);

        row.insertCell().textContent = line.quantity;
        row.insertCell().textContent = formatPrice(line.previousPrice);
        row.insertCell().textContent = formatPrice(line.unitPrice);

        renderChange(row.insertCell(), {
            status: line.priceStatus,
            difference: line.priceDifference,
            percentage: line.pricePercentage
        });
    }

    updateSummary(invoice.invoiceLines);
    setEditing(false);
    filterProducts('ALL');
}

function updateSummary(lines) {
    const statuses = ['INCREASE', 'UNCHANGED', 'DECREASE', 'NEW'];

    for (const status of statuses) {
        const count = lines.filter(line => line.priceStatus === status).length;

        document.querySelector(`#${status.toLowerCase()}-count`).textContent = count;
    }
}

function filterProducts(filter) {
    for (const row of invoiceRows.rows) {
        row.hidden = filter !== 'ALL' && row.dataset.priceStatus !== filter;
    }

    for (const button of invoiceFilters) {
        button.setAttribute('aria-pressed', button.dataset.filter === filter);
    }
}

function setEditing(editing) {
    editButton.hidden = editing;
    saveButton.hidden = !editing;
    cancelButton.hidden = !editing;

    editFeedback.textContent = '';

    saveButton.disabled = false;
    cancelButton.disabled = false;

    for (const button of invoiceFilters) {
        button.disabled = editing;
    }
}

function addInput(cell, value, label, type = 'text') {
    const input = document.createElement('input');

    input.type = type;
    input.value = value ?? '';
    input.setAttribute('aria-label', label);

    if (type === 'number') {
        input.step = 'any';
        input.min = '0';
    }

    cell.replaceChildren(input);
}

function editInvoice() {
    filterProducts('ALL');
    setEditing(true);

    for (let i = 0; i < currentInvoice.invoiceLines.length; i++) {
        const line = currentInvoice.invoiceLines[i];
        const cells = invoiceRows.rows[i].cells;

        addInput(cells[0], line.productNumber, 'Varenummer');
        addInput(cells[1], line.productName, 'Varenavn');
        addInput(cells[2], line.quantity, 'Antal', 'number');
        addInput(cells[4], line.unitPrice, 'Indkøbspris', 'number');
    }
}

async function saveInvoice() {
    const invoice = currentInvoice;
    const invoiceLines = [];

    let nameChanged = false;

    for (let i = 0; i < invoice.invoiceLines.length; i++) {
        const original = invoice.invoiceLines[i];
        const inputs = invoiceRows.rows[i].querySelectorAll('input');

        const productName = inputs[1].value.trim();
        const quantity = inputs[2].valueAsNumber;
        const unitPrice = inputs[3].valueAsNumber;

        if (!productName ||
            !Number.isFinite(quantity) ||
            quantity <= 0 ||
            !Number.isFinite(unitPrice) ||
            unitPrice < 0) {

            editFeedback.textContent = 'Kontrollér varenavn, antal og pris.';
            return;
        }

        if (productName !== original.productName) {
            nameChanged = true;
        }

        invoiceLines.push({
            id: original.id,
            productNumber: inputs[0].value.trim(),
            productName: productName,
            quantity: quantity,
            unitPrice: unitPrice
        });
    }

    if (nameChanged && !confirm('Ændring af et fælles varenavn kan også ændre andre fakturaer. Fortsæt?')) {
        return;
    }

    saveButton.disabled = true;
    cancelButton.disabled = true;
    editFeedback.textContent = '';

    try {
        const updated = await apiRequest(`/invoices/${invoice.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                invoiceLines: invoiceLines
            })
        });

        if (location.hash === `#invoice-${invoice.id}` &&
            currentInvoice === invoice) {

            renderInvoice(updated);
        }

    } catch (error) {
        if (currentInvoice === invoice) {
            editFeedback.textContent = error.message;
        }

    } finally {
        if (currentInvoice === invoice) {
            saveButton.disabled = false;
            cancelButton.disabled = false;
        }
    }
}

for (const button of invoiceFilters) {
    button.onclick = () => filterProducts(button.dataset.filter);
}

editButton.onclick = editInvoice;
saveButton.onclick = saveInvoice;
cancelButton.onclick = () => renderInvoice(currentInvoice);
