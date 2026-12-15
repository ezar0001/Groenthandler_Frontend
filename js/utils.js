
function formatPrice(price, currency = '') {
    if (price == null) {
        return '—';
    }

    const formatted = Number(price).toLocaleString('da-DK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4
    });

    if (currency && currency.toUpperCase() === 'DKK') {
        return formatted + ' kr.';
    }

    if (currency) {
        return formatted + ' ' + currency;
    }

    return formatted;
}

function formatQuantity(quantity, unit) {
    if (quantity == null) {
        return '—';
    }

    return `${quantity} ${unit ?? ''}`.trim();
}

function showMessage(element, text, isError = false) {
    element.textContent = text;
    element.classList.toggle('error', isError);
}

function renderChange(element, comparison, currency = '', showPercentage = true) {
    if (!comparison) {
        element.textContent = '—';
        return;
    }

    element.classList.add('price-' + comparison.status.toLowerCase());

    switch (comparison.status) {
        case 'NEW':
            element.textContent = 'Ny vare';
            return;

        case 'NOT_COMPARABLE':
            element.textContent = 'Kan ikke sammenlignes';
            return;

        case 'UNCHANGED':
            element.textContent = 'Uændret';
            return;
    }

    let sign = '';

    if (comparison.status === 'INCREASE') {
        sign = '+';
    }

    element.textContent = sign + formatPrice(comparison.difference, currency);

    if (showPercentage && comparison.percentage != null) {
        element.textContent += ` (${sign}${Number(comparison.percentage).toFixed(2)}%)`;
    }
}
