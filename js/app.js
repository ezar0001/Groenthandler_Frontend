// API-endpoints
const apiUrl = 'http://localhost:8080/api/invoices';
const endpoint = `${apiUrl}/upload`;

const fileInput = document.querySelector('#file');
const status = document.querySelector('#status');
const button = document.querySelector('#submit');
const zone = document.querySelector('#drop-zone');

// Viser beskeder og fejlbeskeder
function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
}

// US7 - Henter alle fakturaer fra databasen
async function loadInvoices() {
    const response = await fetch(apiUrl);

    if (!response.ok) {
        throw new Error('Kunne ikke hente fakturaerne.');
    }
    const invoices = await response.json();

    const history = document.querySelector('#history');

    history.replaceChildren();

    // Hvis der ikke findes nogen fakturaer
    if (invoices.length === 0) {
        const empty = document.createElement('p');

        empty.id = 'empty';
        empty.textContent = 'Ingen fakturaer fundet.';

        history.append(empty);

        return;
    }
    // Viser alle gemte fakturaer
    for (const invoice of invoices) {
        addInvoice(invoice);
    }
}


// US7 - Navigation mellem forsiden, fakturasiden og varedetaljesiden (US9)
async function navigate() {
    const match = location.hash.match(/^#invoice-(\d+)$/);
    const productMatch = location.hash.match(/^#product-(\d+)$/);

    const home = document.querySelector('#home');
    const result = document.querySelector('#result');
    const productDetail = document.querySelector('#product-detail');
    const nav = document.querySelector('#nav');

    // US9 - Viser varens detaljeside med prishistorik
    if (productMatch) {

        const productId = Number(productMatch[1]);

        try {

            home.hidden = true;
            result.hidden = true;
            if (productDetail) {
                productDetail.hidden = false;
            }

            nav.textContent = 'Forside';
            nav.href = '#home';

            await window.priceHistory.loadProductPriceHistory(productId);

        } catch (error) {

            location.hash = 'home';

            message(error.message, true);
        }

        return;
    }

    // Viser forsiden
    if (!match) {
        home.hidden = false;
        result.hidden = true;
        if (productDetail) {
            productDetail.hidden = true;
        }

        nav.textContent = 'Fakturaoversigt';
        nav.href = '#history-section';

        return;
    }
    // Henter fakturaens database-ID
    const id = Number(match[1]);

    try {
        // Henter den valgte faktura fra backend
        const response = await fetch(`${apiUrl}/${id}`);

        if (!response.ok) {
            throw new Error('Fakturaen kunne ikke findes.');
        }
        const invoice = await response.json();

        // Undgår at vise en faktura, hvis brugeren
        // har navigeret væk under hentningen
        if (location.hash !== match[0]) {
            return;
        }
        home.hidden = true;
        result.hidden = false;
        if (productDetail) {
            productDetail.hidden = true;
        }

        nav.textContent = 'Forside';
        nav.href = '#home';

        window.priceHistory?.rememberInvoiceHash(location.hash);

        renderInvoice(invoice);
        setupEditing(invoice);
    } catch (error) {
        location.hash = 'home';

        message(error.message, true);
    }
}


function renderInvoice(result) {
    document.querySelector('#invoice-title').textContent =
        `Faktura #${result.invoiceNumber ?? 'ukendt'}`;

    document.querySelector('#details').textContent = [
        result.supplierName,
        result.invoiceDate,
        result.currency
    ].filter(Boolean).join(' · ');

    const lines = document.querySelector('#lines');

    lines.replaceChildren();

    for (const line of result.invoiceLines ?? []) {
        if (!line) {
            continue;
        }
        const row = lines.insertRow();

        row.dataset.priceStatus = line.priceStatus ?? '';

        const values = [
            line.productNumber ?? line.productCode,
            line.productName,
            line.quantity,
            formatPrice(line.previousPrice),
            formatPrice(line.unitPrice)
        ];

        for (const [index, value] of values.entries()) {

            const cell = row.insertCell();

            if (index === 1 && line.productId != null) {
                const link = document.createElement('a');

                link.href = `#product-${line.productId}`;
                link.className = 'product-link';
                link.textContent = value ?? 'Ikke aflæst';

                cell.append(link);
            } else {
                cell.textContent = value ?? 'Ikke aflæst';
            }
        }

        const changeCell = row.insertCell();

        renderPriceChange(changeCell, line);
    }

    updatePriceSummary(result.invoiceLines ?? []);

    filterProducts('ALL');

    document.querySelectorAll('#result .filters button').forEach(button => {
        button.disabled = false;
    });
}



function updatePriceSummary(invoiceLines) {

    const counts = {
        INCREASE: 0,
        UNCHANGED: 0,
        DECREASE: 0,
        NEW: 0
    };

    for (const line of invoiceLines) {

        if (line && Object.hasOwn(counts, line.priceStatus)) {
            counts[line.priceStatus]++;
        }
    }

    document.querySelector('#increase-count').textContent =
        counts.INCREASE;

    document.querySelector('#unchanged-count').textContent =
        counts.UNCHANGED;

    document.querySelector('#decrease-count').textContent =
        counts.DECREASE;

    document.querySelector('#new-count').textContent =
        counts.NEW;
}

function filterProducts(filter) {

    const rows = document.querySelectorAll('#lines tr');

    for (const row of rows) {

        row.hidden =
            filter !== 'ALL' &&
            row.dataset.priceStatus !== filter;
    }

    const buttons = document.querySelectorAll('#result .filters button');

    for (const button of buttons) {

        button.setAttribute(
            'aria-pressed',
            button.dataset.filter === filter
        );
    }
}

function formatPrice (price){
    if(price==null){
        return '_';
    }

    return Number (price).toLocaleString('da-DK', {minimumFractionDigits:2, maximumFractionDigits:4})
}

function renderPriceChange(cell, line) {

    switch (line.priceStatus) {

        case 'INCREASE':
            cell.classList.add('price-increase');
            break;

        case 'DECREASE':
            cell.classList.add('price-decrease');
            break;

        case 'UNCHANGED':
            cell.classList.add('price-unchanged');
            cell.textContent = 'Uændret';
            return;

        case 'NEW':
            cell.classList.add('price-new');
            cell.textContent = 'Ny vare';
            return;

        case 'NOT_COMPARABLE':
            cell.classList.add('price-new');
            cell.textContent = 'Kan ikke sammenlignes';
            return;

        default:
            cell.textContent = '—';
            return;
    }

    const difference = line.priceDifference;

    if (difference == null) {
        cell.textContent = '—';
        return;
    }

    const sign = difference > 0 ? '+' : '';

    cell.textContent = `${sign}${formatPrice(difference)}`;

    if (line.pricePercentage != null) {
        cell.textContent +=
            ` (${sign}${Number(line.pricePercentage).toFixed(2)}%)`;
    }
}

// US7 - Viser en gemt faktura i fakturaoversigten
function addInvoice(result) {
    document.querySelector('#empty')?.remove();

    const card = document.createElement('article');

    const title = document.createElement('strong');

    title.textContent =
        result.supplierName ?? 'Ukendt leverandør';

    const info = document.createElement('p');

    info.textContent =
        `Faktura #${result.invoiceNumber ?? 'ukendt'} · ${result.invoiceDate ?? 'Ukendt dato'}`;

    const note = document.createElement('p');

    note.className = 'muted';
    note.textContent = 'Prissammenligning afventer';

    const view = document.createElement('button');

    view.textContent = 'Se faktura';

    // US7 - Bruger fakturaens database-ID
    view.addEventListener('click', () => {
        location.hash = `invoice-${result.id}`;
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete-invoice';
    remove.textContent = 'Slet faktura';

    const feedback = document.createElement('p');
    feedback.setAttribute('role', 'status');

    remove.onclick = async () => {
        if (!confirm(`Vil du permanent slette faktura #${result.invoiceNumber}?`)) {
            return;
        }
        remove.disabled = true;

        try {
            const response = await fetch(`${apiUrl}/${result.id}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                throw new Error(`Sletning mislykkedes (${response.status}).`);
            }
            card.remove();
            await loadInvoices();
        } catch (error) {
            feedback.textContent = error.message;

            if (!card.isConnected) {
                message('Opdater fakturaoversigten.', true);
            }
        } finally {
            remove.disabled = false;
        }
    };

    card.append(title, info, note, view, remove, feedback);
    document.querySelector('#history').append(card);
}

// US1 - Uploader PDF-fakturaen til backend
async function upload(file) {
    if (button.disabled || !file) {
        return;
    }
    // Kontrollerer filtype og filstørrelse
    if (
        !file.name.toLowerCase().endsWith('.pdf') ||
        file.size === 0 ||
        file.size > 10 * 1024 * 1024
    ) {
        message(
            'Vælg en gyldig PDF på højst 10 MB.',
            true
        );

        return;
    }
    button.disabled = true;
    fileInput.disabled = true;
    button.textContent = 'Behandler…';

    document.querySelector('#selected').textContent =
        file.name;

    message('Fakturaen behandles. Vent venligst…');

    try {
        const data = new FormData();

        data.append('file', file);

        // Sender PDF-filen til backend
        const response = await fetch(endpoint, {
            method: 'POST',
            body: data
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(
                result?.message ||
                `Serverfejl (${response.status})`
            );
        }
        // US7 - Genindlæser fakturaerne fra databasen
        try {
            await loadInvoices();

            message(
                'Fakturaen er uploadet og gemt i databasen.'
            );
        } catch (error) {
            message(
                'Upload gennemført, men fakturaoversigten kunne ikke opdateres.',
                true
            );
        }
    } catch (error) {
        message(
            error.message || 'Kunne ikke forbinde til backend.',
            true
        );
    } finally {
        button.disabled = false;
        fileInput.disabled = false;
        fileInput.value = '';
        button.textContent = 'Upload PDF';
    }
}

// Åbner filvælgeren
button.addEventListener('click', () => {
    fileInput.click();
});

// Uploader den valgte fil
fileInput.addEventListener('change', () => {
    upload(fileInput.files[0]);
});

// Drag and drop
zone.addEventListener('dragover', e => {
    e.preventDefault();

    zone.classList.add('active');
});

zone.addEventListener('dragleave', () => {
    zone.classList.remove('active');
});

zone.addEventListener('drop', e => {
    e.preventDefault();

    zone.classList.remove('active');

    upload(e.dataTransfer.files[0]);
});

// Håndterer navigation
window.addEventListener('hashchange', navigate);

// US7 - Henter gemte fakturaer ved opstart
loadInvoices().catch(error => {
    message(error.message, true);
});

document.querySelectorAll('#result .filters button').forEach(button => {

    button.addEventListener('click', () => {

        filterProducts(button.dataset.filter);

    });
});

navigate();

// US7 - Manuel redigering af faktura
function setupEditing(invoice) {
    document.querySelector('#edit-controls')?.remove();
    const controls = document.createElement('div');
    controls.id = 'edit-controls';
    const edit = document.createElement('button');
    edit.textContent = 'Rediger faktura';
    controls.append(edit);
    document.querySelector('#invoice-title').after(controls);
    edit.addEventListener('click', () => editInvoice(invoice, controls));
}

function editInvoice(invoice, controls) {
    filterProducts('ALL');

    document.querySelectorAll('#result .filters button').forEach(button => {
        button.disabled = true;
    });
    const table = document.querySelector('#lines');
    const fields = ['productNumber', 'productName', 'quantity', 'unitPrice'];
    const inputs = invoice.invoiceLines.map((line, index) => {
        const row = table.rows[index];
        return fields.map((field, i) => {
            const input = document.createElement('input');
            input.type = i >= 2 ? 'number' : 'text';
            input.value = line[field] ?? '';
            input.style.width = '100%';
            input.setAttribute('aria-label', field);
            if (i >= 2) {
                input.step = 'any';
                input.min = '0';
            }
            row.cells[[0, 1, 2, 4][i]].replaceChildren(input);
            return input;
        });
    });
    const save = document.createElement('button');
    save.textContent = 'Gem ændringer';
    const cancel = document.createElement('button');
    cancel.textContent = 'Annuller';
    const feedback = document.createElement('p');
    feedback.setAttribute('role', 'status');
    controls.replaceChildren(save, cancel, feedback);
    cancel.onclick = () => {
        renderInvoice(invoice);
        setupEditing(invoice);
    };
    save.onclick = async () => {
        const invoiceLines = inputs.map((row, i) => ({
            id: invoice.invoiceLines[i].id,
            productNumber: row[0].value.trim(),
            productName: row[1].value.trim(),
            quantity: row[2].value === '' ? null : Number(row[2].value),
            unitPrice: row[3].value === '' ? null : Number(row[3].value)
        }));
        if (invoiceLines.some(l =>
            !l.productName ||
            !Number.isFinite(l.quantity) ||
            l.quantity <= 0 ||
            !Number.isFinite(l.unitPrice) ||
            l.unitPrice < 0
        )) {
            feedback.textContent = 'Kontrollér varenavn, antal og pris.';
            return;
        }
        if (invoiceLines.some((l, i) => l.productName !== invoice.invoiceLines[i].productName) &&
            !window.confirm('Ændring af et fælles varenavn kan også ændre navnet på andre fakturaer. Fortsæt?')) {
            return;
        }
        save.disabled = cancel.disabled = true;
        try {
            const response = await fetch(`${apiUrl}/${invoice.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({invoiceLines})
            });
            if (!response.ok) {
                throw new Error(`Rettelser kunne ikke gemmes (${response.status}).`);
            }
            const updated = await response.json();
            if (location.hash === `#invoice-${invoice.id}`) {
                renderInvoice(updated);
                setupEditing(updated);
            }
        } catch (error) {
            feedback.textContent = error.message;
        } finally {
            save.disabled = cancel.disabled = false;
        }
    };
}
