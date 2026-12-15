
const homePage = document.querySelector('#home');
const invoicePage = document.querySelector('#result');
const productPage = document.querySelector('#product-detail');
const nav = document.querySelector('#nav');

let lastInvoiceHash = '';

function showPage(page) {
    homePage.hidden = page !== homePage;
    invoicePage.hidden = page !== invoicePage;
    productPage.hidden = page !== productPage;

    if (page === homePage) {
        nav.textContent = 'Fakturaoversigt';
        nav.href = '#history-section';

    } else {
        nav.textContent = 'Forside';
        nav.href = '#home';
    }
}

async function navigate() {
    const hash = location.hash;

    const invoiceMatch = hash.match(/^#invoice-(\d+)$/);
    const productMatch = hash.match(/^#product-(\d+)$/);

    try {
        if (invoiceMatch) {
            const invoice = await apiRequest(`/invoices/${invoiceMatch[1]}`);

            if (location.hash !== hash) {
                return;
            }

            lastInvoiceHash = hash;

            renderInvoice(invoice);
            showPage(invoicePage);

        } else if (productMatch) {
            showPage(productPage);

            await loadProductPriceHistory(
                Number(productMatch[1]), 'all'
            );

        } else {
            showPage(homePage);

            if (hash === '#history-section') {
                document.querySelector('#history-section').scrollIntoView();
            }
        }

    } catch (error) {
        if (location.hash === hash) {
            location.hash = 'home';
            showMessage(uploadStatus, error.message, true);
        }
    }
}

window.addEventListener('hashchange', navigate);

loadInvoices().catch(error => {
    showMessage(uploadStatus, error.message, true);
});

navigate();

