
const fileInput = document.querySelector('#file');
const uploadButton = document.querySelector('#submit');
const dropZone = document.querySelector('#drop-zone');
const uploadStatus = document.querySelector('#status');
const historyList = document.querySelector('#history');

async function loadInvoices() {
    const invoices = await apiRequest('/invoices');
    historyList.replaceChildren();

    if (invoices.length === 0) {
        historyList.textContent = 'Ingen fakturaer uploadet endnu.';
        return;
    }

    for (const invoice of invoices) {
        addInvoice(invoice);
    }
}

function addInvoice(invoice) {
    const card = document.createElement('article');
    const title = document.createElement('strong');
    const info = document.createElement('p');
    const view = document.createElement('button');
    const remove = document.createElement('button');

    title.textContent = invoice.supplierName;

    info.textContent = `Faktura #${invoice.invoiceNumber} · ${invoice.invoiceDate}`;

    view.textContent = 'Se faktura';
    remove.textContent = 'Slet faktura';
    remove.className = 'delete-invoice';

    view.onclick = () => {
        location.hash = `invoice-${invoice.id}`;
    };

    remove.onclick = () => deleteInvoice(invoice, card, remove);

    card.append(title, info, view, remove);
    historyList.append(card);
}

async function deleteInvoice(invoice, card, button) {
    if (!confirm(`Vil du permanent slette faktura #${invoice.invoiceNumber}?`)) {
        return;
    }

    button.disabled = true;

    try {
        await apiRequest(`/invoices/${invoice.id}`, {
            method: 'DELETE'
        });

        card.remove();

        if (historyList.children.length === 0) {
            historyList.textContent = 'Ingen fakturaer uploadet endnu.';
        }

        showMessage(uploadStatus, 'Fakturaen er slettet.');

    } catch (error) {
        showMessage(uploadStatus, error.message, true);

    } finally {
        button.disabled = false;
    }
}

async function upload(file) {
    if (!file || uploadButton.disabled) {
        return;
    }

    if (!file.name.toLowerCase().endsWith('.pdf') ||
        file.size === 0 || file.size > 10 * 1024 * 1024) {

        showMessage(uploadStatus, 'Vælg en gyldig PDF på højst 10 MB.', true);
        fileInput.value = '';
        return;
    }

    uploadButton.disabled = true;
    fileInput.disabled = true;
    uploadButton.textContent = 'Behandler…';

    document.querySelector('#selected').textContent = file.name;

    showMessage(uploadStatus, 'Fakturaen behandles.');

    try {
        const data = new FormData();
        data.append('file', file);

        await apiRequest('/invoices/upload', {
            method: 'POST',
            body: data
        });

        try {
            await loadInvoices();
            showMessage(uploadStatus, 'Fakturaen er uploadet og gemt.');

        } catch (error) {
            showMessage(
                uploadStatus,
                'Fakturaen er gemt, men oversigten kunne ikke opdateres.',
                true
            );
        }

    } catch (error) {
        showMessage(uploadStatus, error.message, true);

    } finally {
        uploadButton.disabled = false;
        fileInput.disabled = false;
        uploadButton.textContent = 'Upload PDF';
        fileInput.value = '';
    }
}

uploadButton.onclick = () => fileInput.click();

fileInput.onchange = () => upload(fileInput.files[0]);

dropZone.addEventListener('dragover', event => {
    event.preventDefault();
    dropZone.classList.add('active');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('active');
});

dropZone.addEventListener('drop', event => {
    event.preventDefault();
    dropZone.classList.remove('active');
    upload(event.dataTransfer.files[0]);
});
