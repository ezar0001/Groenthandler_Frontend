const endpoint = 'http://localhost:8080/api/invoices/upload';

const fileInput = document.querySelector('#file');
const status = document.querySelector('#status');
const button = document.querySelector('#submit');
const zone = document.querySelector('#drop-zone');

const invoices = [];


// Viser beskeder og fejlbeskeder
function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
}


// Navigation mellem forsiden og fakturasiden
function navigate() {
    const match = location.hash.match(/^#invoice-(\d+)$/);
    const invoice = match ? invoices[Number(match[1])] : null;

    document.querySelector('#home').hidden = !!invoice;
    document.querySelector('#result').hidden = !invoice;

    const nav = document.querySelector('#nav');

    nav.textContent = invoice ? 'Forside' : 'Fakturaoversigt';
    nav.href = invoice ? '#home' : '#history-section';

    if (invoice) {
        renderInvoice(invoice);
    }
}


// Viser oplysninger om den valgte faktura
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

        const values = [
            line.productNumber ?? line.productCode,
            line.productName,
            line.quantity,
            '—',
            line.unitPrice,
            '—'
        ];

        for (const value of values) {
            row.insertCell().textContent = value ?? 'Ikke aflæst';
        }
    }
}


// Tilføjer en faktura til fakturaoversigten
function addInvoice(result, file) {
    const index = invoices.push(result) - 1;

    document.querySelector('#empty')?.remove();

    const card = document.createElement('article');

    const title = document.createElement('strong');
    title.textContent = result.supplierName ?? 'Ukendt leverandør';

    const info = document.createElement('p');
    info.textContent =
        `Faktura #${result.invoiceNumber ?? 'ukendt'} · ${result.invoiceDate ?? file.name}`;

    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'Prissammenligning afventer';

    const view = document.createElement('button');
    view.textContent = 'Se faktura';

    view.addEventListener('click', () => {
        location.hash = `invoice-${index}`;
    });

    card.append(title, info, note, view);

    document.querySelector('#history').prepend(card);
}


// Uploader PDF-fakturaen til backend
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
        message('Vælg en gyldig PDF på højst 10 MB.', true);
        return;
    }

    button.disabled = true;
    fileInput.disabled = true;
    button.textContent = 'Behandler…';

    document.querySelector('#selected').textContent = file.name;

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
                result?.message || `Serverfejl (${response.status})`
            );
        }

        if (!result || !Array.isArray(result.invoiceLines)) {
            throw new Error('Ugyldigt svar fra serveren.');
        }

        addInvoice(result, file);

        message(
            'Fakturaen er uploadet og aflæst. Kontrollér oplysningerne.'
        );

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

navigate();