const supplierApi = 'http://localhost:8080/api/suppliers';
const supplierList = document.querySelector('#supplier-list');
const supplierStatus = document.querySelector('#supplier-status');
const supplierDetails = document.querySelector('#supplier-details');
let selection = 0;

async function getData(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Kunne ikke hente data (${response.status}).`);
    }
    return response.json();
}

function showTable(container, headings, rows, emptyMessage) {
    container.replaceChildren();
    if (rows.length === 0) {
        container.textContent = emptyMessage;
        return;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'scroll';
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    for (const heading of headings) {
        const cell = document.createElement('th');
        cell.scope = 'col';
        cell.textContent = heading;
        header.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
        const row = body.insertRow();
        for (const value of values) {
            const cell = row.insertCell();
            if (value instanceof HTMLElement) {
                cell.append(value);
            } else {
                cell.textContent = value ?? '—';
            }
        }
    }
    wrapper.append(table);
    container.append(wrapper);
}

async function selectSupplier(supplier, button) {
    const current = ++selection;
    supplierDetails.hidden = true;
    supplierStatus.textContent = 'Henter leverandørens oplysninger...';
    for (const item of supplierList.querySelectorAll('button')) {
        item.setAttribute('aria-pressed', String(item === button));
    }
    try {
        const [products, invoices] = await Promise.all([
            getData(`${supplierApi}/${supplier.id}/products`),
            getData(`${supplierApi}/${supplier.id}/invoices`)
        ]);
        if (current !== selection) {
            return;
        }
        document.querySelector('#supplier-name').textContent = supplier.name;
        showTable(document.querySelector('#supplier-products'),
            ['Varenummer', 'Varenavn'],
            products.map(product => [product.productNumber, product.name]),
            'Ingen registrerede varer.');
        showTable(document.querySelector('#supplier-invoices'),
            ['Fakturanummer', 'Dato', 'Detaljer'],
            invoices.map(invoice => {
                const link = document.createElement('a');
                link.href = `index.html#invoice-${encodeURIComponent(invoice.id)}`;
                link.textContent = 'Se faktura';
                return [invoice.invoiceNumber, invoice.invoiceDate, link];
            }),
            'Ingen tidligere fakturaer.');
        supplierDetails.hidden = false;
        supplierStatus.textContent = '';
    } catch (error) {
        if (current === selection) {
            supplierStatus.textContent = error.message;
        }
    }
}

async function loadSuppliers() {
    supplierStatus.textContent = 'Henter leverandører...';
    try {
        const suppliers = await getData(supplierApi);
        supplierList.replaceChildren();
        supplierStatus.textContent = suppliers.length ? '' : 'Ingen registrerede leverandører.';
        for (const supplier of suppliers) {
            const card = document.createElement('article');
            const name = document.createElement('h2');
            name.textContent = supplier.name;
            const cvr = document.createElement('p');
            cvr.textContent = `CVR: ${supplier.cvr || 'Ikke registreret'}`;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Vælg leverandør';
            button.setAttribute('aria-pressed', 'false');
            button.addEventListener('click', () => selectSupplier(supplier, button));
            card.append(name, cvr, button);
            supplierList.append(card);
        }
    } catch (error) {
        supplierStatus.textContent = error.message;
    }
}

loadSuppliers();
