
const historyFilters = document.querySelectorAll('#price-history-filters button');
const historyStatus = document.querySelector('#price-history-status');

let currentProductId = null;
let currentPeriod = 'all';

async function loadProductPriceHistory(productId, period) {
    currentProductId = productId;
    currentPeriod = period;

    for (const button of historyFilters) {
        button.setAttribute(
            'aria-pressed',
            button.dataset.period === period
        );
    }

    const back = document.querySelector('#product-back-invoice');

    back.href = lastInvoiceHash || '#home';
    back.hidden = !lastInvoiceHash;

    showMessage(historyStatus, 'Indlæser prishistorik…');

    const data = await apiRequest(`/products/${productId}/price-history?period=${encodeURIComponent(period)}`);

    if (location.hash !== `#product-${productId}` || currentPeriod !== period) {
        return;
    }

    document.querySelector('#product-title').textContent = data.productName;

    document.querySelector('#product-meta').textContent = [data.productNumber, data.supplierName].filter(Boolean).join(' · ');

    const entries = data.priceHistory;

    renderHistoryStats(entries, data.periodComparison, data.comparableSeries);
    renderHistoryChart(entries, data.comparableSeries);
    renderHistoryTable(entries);

    showMessage(historyStatus, `Viser ${entries.length} registrerede indkøbspriser.`);
}

function renderHistoryStats(entries, comparison, comparableSeries) {
    const latest = document.querySelector('#ph-latest-price');
    const min = document.querySelector('#ph-min-price');
    const max = document.querySelector('#ph-max-price');
    const change = document.querySelector('#ph-change');

    latest.textContent = '—';
    min.textContent = '—';
    max.textContent = '—';
    change.textContent = '—';
    change.className = '';

    if (entries.length === 0) {
        return;
    }

    const last = entries[entries.length - 1];

    latest.textContent = formatPrice(last.unitPrice, last.currency);

    if (!comparableSeries) {
        change.textContent = 'Kan ikke sammenlignes';
        return;
    }

    const prices = entries.map(entry => Number(entry.unitPrice));

    min.textContent = formatPrice(Math.min(...prices), last.currency);
    max.textContent = formatPrice(Math.max(...prices), last.currency);

    renderChange(change, comparison, last.currency);
}

function renderHistoryTable(entries) {
    const tbody = document.querySelector('#price-history-rows');

    tbody.replaceChildren();

    if (entries.length === 0) {
        const cell = tbody.insertRow().insertCell();

        cell.colSpan = 6;
        cell.textContent = 'Ingen indkøbspriser i den valgte periode.';
        return;
    }

    for (const entry of entries) {
        const row = tbody.insertRow();

        row.insertCell().textContent = entry.invoiceDate;

        const link = document.createElement('a');

        link.href = `#invoice-${entry.invoiceId}`;
        link.textContent = `#${entry.invoiceNumber}`;

        row.insertCell().append(link);

        row.insertCell().textContent = entry.supplierName;

        row.insertCell().textContent =
            formatPrice(entry.unitPrice, entry.currency);

        renderChange(row.insertCell(), entry.comparison, entry.currency, false);

        row.insertCell().textContent = formatQuantity(entry.quantity, entry.unit);
    }
}

// Hjælper med at oprette SVG-elementer til grafen.
function svgElement(name, attributes) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);

    for (const key of Object.keys(attributes)) {
        element.setAttribute(key, attributes[key]);
    }

    return element;
}

function renderHistoryChart(entries, comparableSeries) {
    const container = document.querySelector('#price-history-chart');

    container.replaceChildren();

    if (entries.length === 0) {
        container.textContent = 'Ingen prisdata i den valgte periode.';
        return;
    }

    if (!comparableSeries) {
        container.textContent = 'Priserne kan ikke vises i én samlet graf.';
        return;
    }

    const width = 820;
    const height = 270;

    const left = 85;
    const right = 35;
    const top = 24;
    const bottom = 46;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    const prices = entries.map(entry => Number(entry.unitPrice));

    const lowest = Math.min(...prices);
    const highest = Math.max(...prices);

    const padding = Math.max((highest - lowest) * 0.15, 0.1);

    const min = Math.max(0, lowest - padding);
    const max = highest + padding;

    const svg = svgElement('svg', {
        viewBox: `0 0 ${width} ${height}`,
        class: 'price-chart-svg',
        role: 'img',
        'aria-label': 'Graf over prisudvikling'
    });

    // Vandrette gitterlinjer og priser på y-aksen.
    for (let i = 0; i <= 4; i++) {
        const y = top + plotHeight * i / 4;
        const price = max - (max - min) * i / 4;

        svg.append(svgElement('line', {
            x1: left,
            y1: y,
            x2: width - right,
            y2: y,
            class: 'chart-grid'
        }));

        const label = svgElement('text', {
            x: left - 10,
            y: y + 4,
            'text-anchor': 'end',
            class: 'chart-axis-label'
        });

        label.textContent = formatPrice(price, entries[0].currency);

        svg.append(label);
    }

    const points = [];

    for (let i = 0; i < entries.length; i++) {
        let x = left + plotWidth / 2;

        if (entries.length > 1) {
            x = left + i * plotWidth / (entries.length - 1);
        }

        const y = top +
            (max - prices[i]) / (max - min) * plotHeight;

        points.push({
            x: x,
            y: y
        });
    }

    // Forbinder punkterne med en linje.
    if (points.length > 1) {
        const coordinates = points.map(
            point => `${point.x},${point.y}`
        ).join(' ');

        svg.append(svgElement('polygon', {
            points: `${points[0].x},${top + plotHeight} ${coordinates} ${points[points.length - 1].x},${top + plotHeight}`,
            class: 'chart-area'
        }));

        svg.append(svgElement('polyline', {
            points: coordinates,
            class: 'chart-line'
        }));
    }

    const labelStep = Math.max(1, Math.ceil(points.length / 6));

    for (let i = 0; i < points.length; i++) {
        const point = points[i];
        const entry = entries[i];

        const circle = svgElement('circle', {
            cx: point.x,
            cy: point.y,
            r: 5.5,
            class: 'chart-point'
        });

        const title = svgElement('title', {});

        title.textContent = `${entry.invoiceDate} · ${formatPrice(entry.unitPrice, entry.currency)} · Faktura #${entry.invoiceNumber}`;

        circle.append(title);
        svg.append(circle);

        if (i % labelStep === 0 || i === points.length - 1) {
            const label = svgElement('text', {
                x: point.x,
                y: height - 14,
                'text-anchor': 'middle',
                class: 'chart-axis-label'
            });

            label.textContent = entry.invoiceDate;
            svg.append(label);
        }

        if (points.length === 1) {
            const label = svgElement('text', {
                x: point.x,
                y: point.y - 14,
                'text-anchor': 'middle',
                class: 'chart-point-label'
            });

            label.textContent = formatPrice(entry.unitPrice, entry.currency);

            svg.append(label);
        }
    }

    container.append(svg);
}

for (const button of historyFilters) {
    button.onclick = async () => {
        const period = button.dataset.period;

        try {
            await loadProductPriceHistory(currentProductId, period);

        } catch (error) {
            showMessage(historyStatus, error.message, true);
        }
    };
}


