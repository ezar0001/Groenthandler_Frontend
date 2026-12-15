// US9 - Prishistorik på varens detaljeside
(function () {
    const productApiUrl = 'http://localhost:8080/api/products';

    let currentProductId = null;
    let currentPeriod = 'all';
    let lastInvoiceHash = null;

    function formatPrice(value, currency) {
        if (value === null || value === undefined || Number.isNaN(Number(value))) {
            return '—';
        }
        const formatted = Number(value).toFixed(2).replace('.', ',');
        const unit = !currency || currency.toUpperCase() === 'DKK' ? 'kr.' : currency;
        return `${formatted} ${unit}`;
    }

    function formatQuantity(quantity, unit) {
        if (quantity === null || quantity === undefined) {
            return '—';
        }
        return unit ? `${quantity} ${unit}` : `${quantity}`;
    }

    function setActivePeriodButton(period) {
        const buttons = document.querySelectorAll('#price-history-filters button[data-period]');
        buttons.forEach(btn => {
            const isActive = btn.dataset.period === period;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });
    }

    function setStatus(text, isError = false) {
        const statusEl = document.querySelector('#price-history-status');
        if (!statusEl) return;
        statusEl.textContent = text;
        statusEl.classList.toggle('error', isError);
    }

    function updateBackLink() {
        const backInvoice = document.querySelector('#product-back-invoice');
        if (!backInvoice) return;

        if (lastInvoiceHash && /^#invoice-\d+$/.test(lastInvoiceHash)) {
            backInvoice.href = lastInvoiceHash;
            backInvoice.hidden = false;
        } else {
            backInvoice.hidden = true;
        }
    }

    function renderStats(entries, comparison, comparableSeries) {

        const latestEl = document.querySelector('#ph-latest-price');
        const minEl = document.querySelector('#ph-min-price');
        const maxEl = document.querySelector('#ph-max-price');
        const changeEl = document.querySelector('#ph-change');

        latestEl.textContent = '—';
        minEl.textContent = '—';
        maxEl.textContent = '—';
        changeEl.textContent = '—';
        changeEl.className = '';

        if (entries.length === 0) {
            return;
        }

        const latest = entries[entries.length - 1];

        latestEl.textContent = formatPrice(latest.unitPrice, latest.currency
        );

        if (!comparableSeries) {
            changeEl.textContent = 'Kan ikke sammenlignes';
            return;
        }

        const prices = entries.map(entry => Number(entry.unitPrice));

        minEl.textContent = formatPrice(Math.min(...prices), latest.currency
        );

        maxEl.textContent = formatPrice(Math.max(...prices), latest.currency
        );

        if (comparison == null) {
            return;
        }

        let sign = '';

        if (comparison.status === 'INCREASE') {
            sign = '+';
            changeEl.className = 'trend-up';
        } else if (comparison.status === 'DECREASE') {
            changeEl.className = 'trend-down';
        } else {
            changeEl.className = 'trend-flat';
        }

        changeEl.textContent = sign + formatPrice(comparison.difference, latest.currency);

        if (comparison.percentage != null) {
            changeEl.textContent +=
                ` (${sign}${comparison.percentage.toFixed(2)}%)`;
        }
    }

    function renderChart(entries, comparableSeries) {
        const container = document.querySelector('#price-history-chart');
        if (!container) return;
        container.replaceChildren();
        if (!comparableSeries) {

            const message = document.createElement('p');

            message.className = 'muted chart-empty';
            message.textContent =
                'Priserne kan ikke vises i én samlet graf.';

            container.append(message);
            return;
        }

        if (!entries || entries.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'muted chart-empty';
            empty.textContent = 'Ingen prisdata at vise for den valgte tidsperiode.';
            container.append(empty);
            return;
        }

        const svgNS = 'http://www.w3.org/2000/svg';
        const width = 820;
        const height = 270;
        const padLeft = 74;
        const padRight = 32;
        const padTop = 24;
        const padBottom = 46;
        const plotW = width - padLeft - padRight;
        const plotH = height - padTop - padBottom;

        const prices = entries.map(e => Number(e.unitPrice));
        const rawMin = Math.min(...prices);
        const rawMax = Math.max(...prices);
        const span = rawMax - rawMin;
        const padding = span === 0 ? Math.max(rawMax * 0.1, 1) : span * 0.15;
        const minY = Math.max(0, rawMin - padding);
        const maxY = rawMax + padding;
        const yRange = maxY - minY || 1;

        const xFor = index => entries.length === 1
            ? padLeft + plotW / 2
            : padLeft + (index / (entries.length - 1)) * plotW;

        const yFor = price => padTop + plotH - ((price - minY) / yRange) * plotH;

        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'Graf over prisudvikling');
        svg.classList.add('price-chart-svg');

        // Vandrette gitterlinjer og Y-akse labels
        const gridSteps = 4;
        for (let i = 0; i <= gridSteps; i++) {
            const value = minY + (yRange * i) / gridSteps;
            const y = yFor(value);

            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', String(padLeft));
            line.setAttribute('x2', String(width - padRight));
            line.setAttribute('y1', y.toFixed(1));
            line.setAttribute('y2', y.toFixed(1));
            line.setAttribute('class', 'chart-grid');
            svg.append(line);

            const label = document.createElementNS(svgNS, 'text');
            label.setAttribute('x', String(padLeft - 10));
            label.setAttribute('y', (y + 4).toFixed(1));
            label.setAttribute('text-anchor', 'end');
            label.setAttribute('class', 'chart-axis-label');
            label.textContent = formatPrice(value, entries[0].currency);
            svg.append(label);
        }

        const points = entries.map((entry, idx) => ({
            x: xFor(idx),
            y: yFor(Number(entry.unitPrice)),
            entry
        }));

        // Areal og linje hvis der er mindst 2 punkter
        if (points.length >= 2) {
            const areaCoords = [
                `${points[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)}`,
                ...points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`),
                `${points[points.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)}`
            ].join(' ');

            const area = document.createElementNS(svgNS, 'polygon');
            area.setAttribute('points', areaCoords);
            area.setAttribute('class', 'chart-area');
            svg.append(area);

            const polyline = document.createElementNS(svgNS, 'polyline');
            polyline.setAttribute('points', points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
            polyline.setAttribute('class', 'chart-line');
            svg.append(polyline);
        }

        // X-akse dato-labels (undgå overlap ved mange punkter)
        const maxLabels = 6;
        const step = Math.max(1, Math.ceil(points.length / maxLabels));

        points.forEach((p, idx) => {
            const circle = document.createElementNS(svgNS, 'circle');
            circle.setAttribute('cx', p.x.toFixed(1));
            circle.setAttribute('cy', p.y.toFixed(1));
            circle.setAttribute('r', points.length === 1 ? '7' : '5.5');
            circle.setAttribute('class', 'chart-point');

            const title = document.createElementNS(svgNS, 'title');
            title.textContent = `${p.entry.invoiceDate ?? 'Ukendt dato'} · ${formatPrice(p.entry.unitPrice, p.entry.currency)} · Faktura #${p.entry.invoiceNumber ?? 'ukendt'}`;
            circle.append(title);
            svg.append(circle);

            if (points.length === 1) {
                const valueLabel = document.createElementNS(svgNS, 'text');
                valueLabel.setAttribute('x', p.x.toFixed(1));
                valueLabel.setAttribute('y', (p.y - 14).toFixed(1));
                valueLabel.setAttribute('text-anchor', 'middle');
                valueLabel.setAttribute('class', 'chart-point-label');
                valueLabel.textContent = formatPrice(p.entry.unitPrice, p.entry.currency);
                svg.append(valueLabel);
            }

            if (idx % step === 0 || idx === points.length - 1) {
                const dateLabel = document.createElementNS(svgNS, 'text');
                dateLabel.setAttribute('x', p.x.toFixed(1));
                dateLabel.setAttribute('y', String(height - 14));
                dateLabel.setAttribute('text-anchor', 'middle');
                dateLabel.setAttribute('class', 'chart-axis-label');
                dateLabel.textContent = p.entry.invoiceDate ?? 'Ukendt';
                svg.append(dateLabel);
            }
        });

        container.append(svg);
    }

    function renderTable(entries) {
        const tbody = document.querySelector('#price-history-rows');
        if (!tbody) return;
        tbody.replaceChildren();

        if (!entries || entries.length === 0) {
            const row = tbody.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 6;
            cell.className = 'muted';
            cell.textContent = 'Ingen registrerede indkøbspriser i den valgte tidsperiode.';
            return;
        }

        entries.forEach((entry => {
            const row = tbody.insertRow();

            // 1. Fakturadato
            row.insertCell().textContent = entry.invoiceDate ?? 'Ukendt dato';

            // 2. Fakturanr. (klikbart link til fakturaen)
            const invCell = row.insertCell();
            if (entry.invoiceId != null) {
                const link = document.createElement('a');
                link.href = `#invoice-${entry.invoiceId}`;
                link.textContent = `#${entry.invoiceNumber ?? entry.invoiceId}`;
                invCell.append(link);

            } else {
                invCell.textContent = entry.invoiceNumber ?? '—';
            }

            // 3. Leverandør
            row.insertCell().textContent = entry.supplierName ?? '—';

            // 4. Indkøbspris
            const priceCell = row.insertCell();
            const strong = document.createElement('strong');
            strong.textContent = formatPrice(entry.unitPrice, entry.currency);
            priceCell.append(strong);

            // 5. Ændring fra forrige faktura i oversigten
            const changeCell = row.insertCell();
            const comparison = entry.comparison;

            if (comparison == null) {
                changeCell.textContent = '—';
            } else {
                const badge = document.createElement('span');
                badge.classList.add('price-badge');

                switch (comparison.status) {

                    case 'INCREASE':
                        badge.classList.add('increase');
                        badge.textContent =
                            '+' + formatPrice(comparison.difference, entry.currency);
                        break;

                    case 'DECREASE':
                        badge.classList.add('decrease');
                        badge.textContent =
                            formatPrice(comparison.difference, entry.currency);
                        break;

                    case 'UNCHANGED':
                        badge.classList.add('unchanged');
                        badge.textContent = 'Uændret';
                        break;

                    case 'NOT_COMPARABLE':
                        badge.textContent = 'Kan ikke sammenlignes';
                        break;

                    default:
                        badge.textContent = '—';
                }
                changeCell.append(badge);
            }

            // 6. Antal
            row.insertCell().textContent =
                formatQuantity(entry.quantity, entry.unit);

        }));
    }

            async function loadProductPriceHistory(productId, period = currentPeriod) {
                currentProductId = productId;
                currentPeriod = period || 'all';

                setActivePeriodButton(currentPeriod);
                updateBackLink();
                setStatus('Indlæser prishistorik…');

                const query = currentPeriod && currentPeriod !== 'all'
                    ? `?period=${encodeURIComponent(currentPeriod)}`
                    : '?period=all';

                const response = await fetch(`${productApiUrl}/${productId}/price-history${query}`);

                if (!response.ok) {
                    const err = await response.json().catch(() => null);
                    throw new Error(err?.message || 'Kunne ikke hente prishistorik for varen.');
                }

                const data = await response.json();

                // Undgå at opdatere visningen hvis brugeren navigerede væk under hentningen
                if (location.hash !== `#product-${productId}`) {
                    return;
                }

                document.querySelector('#product-title').textContent =
                    data.productName ?? `Vare #${productId}`;

                document.querySelector('#product-meta').textContent = [
                    data.productNumber ? `Varenr. ${data.productNumber}` : null,
                    data.supplierName
                ].filter(Boolean).join(' · ');

                const entries = data.priceHistory ?? [];

                renderStats(
                    entries,
                    data.periodComparison,
                    data.comparableSeries
                );

                renderChart(entries, data.comparableSeries);
                renderTable(entries);

                if (entries.length === 0) {
                    setStatus('Ingen registrerede indkøbspriser i den valgte tidsperiode.');
                } else if (entries.length === 1) {
                    setStatus('Varen har én registreret indkøbspris i den valgte periode.');
                } else {
                    setStatus(`Viser ${entries.length} indkøbspriser sorteret kronologisk.`);
                }
            }

            function initFilterButtons() {
                const container = document.querySelector('#price-history-filters');
                if (!container) return;

                container.addEventListener('click', event => {
                    const btn = event.target.closest('button[data-period]');
                    if (!btn || currentProductId === null) return;

                    const selectedPeriod = btn.dataset.period;
                    loadProductPriceHistory(currentProductId, selectedPeriod).catch(error => {
                        setStatus(error.message || 'Kunne ikke opdatere prishistorik.', true);
                    });
                });
            }

            initFilterButtons();

            window.priceHistory = {
                loadProductPriceHistory(productId) {
                    currentPeriod = 'all';
                    return loadProductPriceHistory(productId, 'all');
                },
                rememberInvoiceHash(hash) {
                    lastInvoiceHash = hash;
                }
            };
        })();

