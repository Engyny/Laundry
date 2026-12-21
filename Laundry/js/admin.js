/**
 * FreshWave Laundry Station - Manager & Admin Analytics Dashboard
 * Revenue KPI metrics, interactive Canvas charts, Inventory stock tracker
 * with low-stock alerts, and Customer CRM records.
 */

document.addEventListener('DOMContentLoaded', function () {
    LaundryStore.init();

    initAdminSession();
    renderAdminDashboard();
    initRestockModal();
    initAddEmployeeModal();
    initAddInventoryModal();
    initStationSettingsForm();

    // Clean Slate & Demo Data actions
    const cleanSlateBtn = document.getElementById('btn-admin-clean-slate');
    if (cleanSlateBtn) {
        cleanSlateBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to reset all orders to 0 (Clean Slate)?\n\nLogin credentials and station supplies will be preserved for live testing.')) {
                LaundryStore.resetToCleanSlate();
                renderAdminDashboard();
                showToast('Clean Slate Activated: 0 active orders in system.');
            }
        });
    }

    const loadDemoBtn = document.getElementById('btn-admin-load-demo');
    if (loadDemoBtn) {
        loadDemoBtn.addEventListener('click', () => {
            if (confirm('Load 10 realistic demo orders and customer records into the system?')) {
                LaundryStore.loadDemoData();
                renderAdminDashboard();
                showToast('Demo Data Loaded: 10 Orders active in system.');
            }
        });
    }

    // Instant Dual-Channel Real-time Broadcast Bus
    if (window.AquartRealtimeBus) {
        window.AquartRealtimeBus.on((msg) => {
            renderAdminDashboard();
            if (msg.type === 'ORDER_SAVED' || msg.type === 'ORDER_STATUS_CHANGED' || msg.type === 'ORDER_PAYMENT_CHANGED') {
                const revCard = document.getElementById('stat-total-revenue')?.closest('.card');
                if (revCard) {
                    revCard.classList.remove('row-highlight-new');
                    void revCard.offsetWidth;
                    revCard.classList.add('row-highlight-new');
                }
            }
        });
    }

    // Re-render when storage changes across tabs (fallback)
    window.addEventListener('storage', (e) => {
        if (e.key === 'freshwave_orders' || e.key === 'freshwave_orders_sync' || e.key === 'freshwave_inventory' || e.key === 'freshwave_inventory_sync' || e.key === 'freshwave_users' || e.key === 'freshwave_customers' || e.key === 'aquart_customer_accounts' || e.key === 'freshwave_feedbacks' || e.key === 'freshwave_feedback_sync' || e.key === 'aquart_realtime_event') {
            renderAdminDashboard();
        }
    });

    window.addEventListener('freshwave_order_updated', () => {
        renderAdminDashboard();
    });

    window.addEventListener('freshwave_feedback_submitted', () => {
        renderFeedbacksSection();
    });

    window.addEventListener('freshwave_inventory_updated', () => {
        renderAdminDashboard();
    });

    window.addEventListener('freshwave_reset', () => {
        renderAdminDashboard();
    });
});

function renderAdminDashboard() {
    const stats = LaundryStore.getAnalytics();

    // Update KPI cards
    document.getElementById('stat-total-revenue').innerText = `₱${stats.totalRevenue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('stat-today-revenue').innerText = `₱${stats.todayRevenue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('stat-total-kg').innerText = `${stats.totalKg} kg`;
    document.getElementById('stat-active-orders').innerText = stats.activeOrders;
    document.getElementById('stat-unpaid-amount').innerText = `₱${stats.unpaidAmount.toFixed(2)}`;
    document.getElementById('stat-unpaid-count').innerText = `${stats.unpaidCount} unpaid orders`;
    document.getElementById('stat-low-stock-count').innerText = `${stats.lowStockCount} items low`;

    // Render Charts using high-dpi HTML5 Canvas
    renderDailyRevenueChart(stats.dailyRevenue);
    renderServiceBreakdownChart(stats.serviceBreakdown);

    // Render Inventory Table
    renderInventoryTable();

    // Render Customer Records
    renderCustomersTable();

    // Render Employee Accounts
    renderEmployeesTable();

    // Render Customer Feedbacks & Service Ratings
    renderFeedbacksSection();
}

/**
 * HIGH-DPI CANVAS BAR CHART: Daily Revenue
 */
function renderDailyRevenueChart(dailyRevenue) {
    const canvas = document.getElementById('daily-revenue-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const width = Math.max(260, canvas.parentElement.clientWidth || 500);
    const height = 240;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Last 7 days data with abbreviated MM/DD labels
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const iso = d.toISOString().split('T')[0];
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        days.push({ iso, label: `${mm}/${dd}`, amount: Number(dailyRevenue[iso] || 0) });
    }

    const totalRevenue7d = days.reduce((sum, d) => sum + d.amount, 0);
    if (totalRevenue7d === 0) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(10, 10, width - 20, height - 20);
        ctx.strokeStyle = '#e2e8f0';
        ctx.strokeRect(10, 10, width - 20, height - 20);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 13px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('No sales in the last 7 days', width / 2, height / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Paid orders will appear here automatically.', width / 2, height / 2 + 12);
        return;
    }

    const maxAmt = Math.max(500, ...days.map(d => d.amount));
    const paddingLeft = 48;
    const paddingRight = 14;
    const paddingBottom = width < 400 ? 38 : 30;
    const paddingTop = 22;
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingBottom - paddingTop;
    const barWidth = Math.min(34, (chartWidth / days.length) * 0.56);
    const step = chartWidth / days.length;

    // Grid lines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '10px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= 4; i++) {
        const yVal = (maxAmt / 4) * i;
        const yPos = height - paddingBottom - (chartHeight / 4) * i;
        ctx.beginPath();
        ctx.moveTo(paddingLeft, yPos);
        ctx.lineTo(width - paddingRight, yPos);
        ctx.stroke();
        ctx.fillText(`₱${Math.round(yVal)}`, paddingLeft - 6, yPos);
    }

    // Draw Bars
    days.forEach((day, idx) => {
        const x = paddingLeft + (idx * step) + (step - barWidth) / 2;
        const barH = (day.amount / maxAmt) * chartHeight;
        const y = height - paddingBottom - barH;

        const grad = ctx.createLinearGradient(0, y, 0, height - paddingBottom);
        grad.addColorStop(0, '#0284c7');
        grad.addColorStop(1, '#38bdf8');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, Math.max(barH, day.amount > 0 ? 3 : 0), [4, 4, 0, 0]);
        ctx.fill();

        // X-axis label (rotated slightly on narrow screens)
        ctx.save();
        ctx.fillStyle = '#475569';
        ctx.font = '10px Plus Jakarta Sans, sans-serif';
        const labelX = x + barWidth / 2;
        const labelY = height - paddingBottom + (width < 400 ? 14 : 15);
        ctx.translate(labelX, labelY);
        if (width < 400) {
            ctx.rotate(-0.45);
            ctx.textAlign = 'right';
        } else {
            ctx.textAlign = 'center';
        }
        ctx.fillText(day.label, 0, 0);
        ctx.restore();

        // Value on top of bar if > 0
        if (day.amount > 0) {
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 9px Plus Jakarta Sans, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`₱${Math.round(day.amount)}`, x + barWidth / 2, Math.max(10, y - 6));
        }
    });
}

/**
 * HIGH-DPI CANVAS DOUGHNUT CHART: Popular Services Breakdown
 * Legend rendered below the chart in HTML to prevent truncation on any screen width.
 */
function renderServiceBreakdownChart(servicesBreakdown) {
    const canvas = document.getElementById('service-breakdown-chart');
    const legendEl = document.getElementById('service-breakdown-legend');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const esc = LaundryStore.escapeHtml ? LaundryStore.escapeHtml : (s => String(s || ''));

    const width = Math.max(220, canvas.parentElement.clientWidth || 300);
    const height = 200;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const labels = Object.keys(servicesBreakdown);
    const values = Object.values(servicesBreakdown);
    const rawTotal = values.reduce((a, b) => a + b, 0);

    const colors = ['#0284c7', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b'];
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width / 2 - 20, height / 2 - 14);
    const innerRadius = radius * 0.6;

    if (rawTotal === 0) {
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.arc(centerX, centerY, innerRadius, 2 * Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 18px Space Grotesk, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('0', centerX, centerY - 8);
        ctx.font = '11px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Orders', centerX, centerY + 12);

        if (legendEl) {
            legendEl.innerHTML = '<div style="font-size:0.82rem;color:#94a3b8;text-align:center;width:100%;">No orders processed yet.</div>';
        }
        return;
    }

    const total = rawTotal;
    let startAngle = -0.5 * Math.PI;

    values.forEach((val, i) => {
        const sliceAngle = (val / total) * 2 * Math.PI;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
        ctx.arc(centerX, centerY, innerRadius, startAngle + sliceAngle, startAngle, true);
        ctx.closePath();
        ctx.fill();
        startAngle += sliceAngle;
    });

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px Space Grotesk, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${total}`, centerX, centerY - 8);
    ctx.font = '11px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('Orders', centerX, centerY + 12);

    if (legendEl) {
        legendEl.innerHTML = labels.map((label, i) => {
            const count = values[i];
            const pct = ((count / total) * 100).toFixed(1);
            const color = colors[i % colors.length];
            return `<div class="admin-donut-legend-item">
                <span class="admin-donut-swatch" style="background:${color};"></span>
                <span class="admin-donut-name">${esc(label)}</span>
                <span class="admin-donut-val">${count} (${pct}%)</span>
            </div>`;
        }).join('');
    }
}

/**
 * INVENTORY TABLE WITH STOCK CONTROLS
 */
function renderInventoryTable() {
    const tableBody = document.getElementById('admin-inventory-tbody');
    if (!tableBody) return;

    const inventory = LaundryStore.getInventory();
    tableBody.innerHTML = '';

    inventory.forEach(item => {
        const tr = document.createElement('tr');
        const isLow = item.stock <= item.minStock;
        const percent = Math.min(100, Math.round((item.stock / (item.minStock * 2.5)) * 100));

        const barColor = isLow ? '#ef4444' : (percent < 50 ? '#f59e0b' : '#10b981');
        const badgeHtml = isLow
            ? `<span class="badge-unpaid" style="font-size: 0.7rem;">LOW STOCK</span>`
            : `<span class="badge-paid" style="font-size: 0.7rem;">OK</span>`;

        tr.innerHTML = `
            <td>
                <div style="font-weight: 700; color: #0f172a;">${item.name}</div>
                <div style="font-size: 0.75rem; color: #94a3b8;">${item.category}</div>
            </td>
            <td>
                <div style="font-size: 0.95rem; font-weight: 800; color: ${isLow ? '#dc2626' : '#0f172a'};">
                    ${item.stock} ${item.unit}
                </div>
                <div style="background: #e2e8f0; height: 6px; border-radius: 3px; width: 100px; margin-top: 4px; overflow: hidden;">
                    <div style="background: ${barColor}; height: 100%; width: ${percent}%;"></div>
                </div>
            </td>
            <td>
                <span style="font-size: 0.8rem; color: #64748b;">${item.minStock} ${item.unit}</span>
            </td>
            <td>${badgeHtml}</td>
            <td>
                <div style="display: flex; gap: 0.35rem; flex-wrap: wrap;">
                    <button class="btn btn-outline btn-sm btn-quick-use" data-id="${item.id}" title="Simulate using 1 unit">- Use 1</button>
                    <button class="btn btn-primary btn-sm btn-open-restock" data-id="${item.id}" data-name="${item.name}" data-unit="${item.unit}">+ Restock</button>
                    <button class="btn btn-outline btn-sm btn-delete-inv" data-id="${item.id}" data-name="${item.name}" style="color: #dc2626; border-color: #fecaca;">Delete</button>
                </div>
            </td>
        `;

        tableBody.appendChild(tr);
    });

    // Event listeners
    document.querySelectorAll('.btn-quick-use').forEach(btn => {
        btn.addEventListener('click', function () {
            const id = this.getAttribute('data-id');
            LaundryStore.adjustStock(id, -1);
            LaundryStore.playAudioChime('tap');
            renderAdminDashboard();
        });
    });

    document.querySelectorAll('.btn-open-restock').forEach(btn => {
        btn.addEventListener('click', function () {
            const id = this.getAttribute('data-id');
            const name = this.getAttribute('data-name');
            const unit = this.getAttribute('data-unit');
            openRestockModal(id, name, unit);
        });
    });

    document.querySelectorAll('.btn-delete-inv').forEach(btn => {
        btn.addEventListener('click', function () {
            const id = this.getAttribute('data-id');
            const name = this.getAttribute('data-name');
            if (confirm(`Delete inventory item "${name}"?`)) {
                LaundryStore.deleteInventoryItem(id);
                renderAdminDashboard();
                showAdminToast(`Deleted "${name}" from inventory.`);
            }
        });
    });
}

function initRestockModal() {
    const modal = document.getElementById('restock-modal');
    const form = document.getElementById('restock-form');
    const closeBtn = document.getElementById('btn-close-restock');

    if (closeBtn && modal) {
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            const invId = document.getElementById('restock-inv-id').value;
            const amount = parseFloat(document.getElementById('restock-amount-input').value) || 0;

            if (amount > 0) {
                LaundryStore.restockItem(invId, amount);
                LaundryStore.playAudioChime('ready');
                showToast(`Restocked ${amount} units successfully!`);
                modal.classList.remove('active');
                renderAdminDashboard();
            }
        });
    }
}

function openRestockModal(invId, name, unit) {
    const modal = document.getElementById('restock-modal');
    if (!modal) return;

    document.getElementById('restock-inv-id').value = invId;
    document.getElementById('restock-item-name').innerText = name;
    document.getElementById('restock-unit-label').innerText = unit;
    document.getElementById('restock-amount-input').value = '10';

    modal.classList.add('active');
}

/**
 * CUSTOMER CRM RECORDS TABLE
 */
function renderCustomersTable() {
    const tableBody = document.getElementById('admin-customers-tbody');
    const cardsEl = document.getElementById('admin-customers-cards');
    if (!tableBody) return;
    const esc = LaundryStore.escapeHtml ? LaundryStore.escapeHtml : (s => String(s || ''));

    const searchEl = document.getElementById('admin-cust-search');
    const sortEl = document.getElementById('admin-cust-sort');
    if (searchEl && !searchEl._bound) {
        searchEl._bound = true;
        searchEl.addEventListener('input', () => renderCustomersTable());
    }
    if (sortEl && !sortEl._bound) {
        sortEl._bound = true;
        sortEl.addEventListener('change', () => renderCustomersTable());
    }

    let customers = [...LaundryStore.getCustomers()];
    const accounts = (LaundryStore.getCustomerAccounts ? LaundryStore.getCustomerAccounts() : []);
    accounts.forEach(acct => {
        const exists = customers.some(c => {
            const cp = LaundryStore.normalizePhPhone ? LaundryStore.normalizePhPhone(c.phone) : c.phone;
            return cp === acct.phone;
        });
        if (!exists) {
            customers.unshift({
                id: acct.id,
                name: acct.fullName,
                phone: acct.phone,
                address: acct.address || 'Registered Customer',
                ordersCount: 0,
                totalSpent: 0
            });
        }
    });

    const q = (searchEl?.value || '').trim().toLowerCase();
    if (q) {
        customers = customers.filter(c =>
            (c.name || '').toLowerCase().includes(q) ||
            (c.phone || '').toLowerCase().includes(q) ||
            (c.id || '').toLowerCase().includes(q)
        );
    }

    const sortBy = sortEl?.value || 'recent';
    if (sortBy === 'name') customers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    else if (sortBy === 'spent') customers.sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0));
    else if (sortBy === 'orders') customers.sort((a, b) => (b.ordersCount || 0) - (a.ordersCount || 0));

    tableBody.innerHTML = '';
    if (cardsEl) cardsEl.innerHTML = '';
    if (customers.length === 0) {
        const emptyMsg = 'No matching customers found.';
        tableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 1.25rem; color: #94a3b8;">${emptyMsg}</td></tr>`;
        if (cardsEl) cardsEl.innerHTML = `<div class="admin-mobile-empty">${emptyMsg}</div>`;
        return;
    }

    customers.forEach(cust => {
        const safeName = esc(cust.name);
        const safeId = esc(cust.id);
        const safePhone = esc(cust.phone || 'N/A');
        const safeAddr = esc(cust.address || 'N/A');
        const spentStr = (cust.totalSpent || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div style="font-weight: 700; color: #0f172a;">${safeName}</div>
                <div style="font-size: 0.75rem; color: #94a3b8;">${safeId}</div>
            </td>
            <td>
                <div style="font-size: 0.82rem; color: #475569;">${safePhone}</div>
                <div style="font-size: 0.75rem; color: #94a3b8;">${safeAddr}</div>
            </td>
            <td>
                <span class="badge-paid" style="font-size: 0.75rem;">${cust.ordersCount ?? 0} orders</span>
            </td>
            <td>
                <div style="font-weight: 800; color: #0284c7;">₱${spentStr}</div>
            </td>
            <td>
                <div style="display: flex; gap: 0.35rem; flex-wrap: wrap;">
                    <a href="staff.html" class="btn btn-outline btn-sm">View in Staff</a>
                    <button type="button" class="btn btn-outline btn-sm btn-reset-cust-pw" data-id="${safeId}" data-phone="${esc(cust.phone || '')}" data-name="${safeName}" style="color: #1d4ed8; border-color: #bfdbfe;">Reset PW</button>
                    <button type="button" class="btn btn-outline btn-sm btn-delete-customer" data-id="${safeId}" data-phone="${esc(cust.phone || '')}" data-name="${safeName}" style="color: #dc2626; border-color: #fecaca;">Remove</button>
                </div>
            </td>
        `;
        tableBody.appendChild(tr);

        if (cardsEl) {
            const card = document.createElement('div');
            card.className = 'admin-mobile-card';
            card.innerHTML = `
                <div class="admin-mobile-card-top">
                    <div>
                        <div style="font-weight: 700; color: #0f172a;">${safeName}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">${safePhone} • ${safeId}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-weight: 800; color: #0284c7;">₱${spentStr}</div>
                        <span class="badge-paid" style="font-size: 0.7rem;">${cust.ordersCount ?? 0} orders</span>
                    </div>
                </div>
                <div style="font-size: 0.78rem; color: #64748b; margin: 0.35rem 0 0.65rem;">${safeAddr}</div>
                <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                    <button type="button" class="btn btn-outline btn-sm btn-reset-cust-pw" data-id="${safeId}" data-phone="${esc(cust.phone || '')}" data-name="${safeName}" style="color: #1d4ed8; border-color: #bfdbfe;">Reset PW</button>
                    <button type="button" class="btn btn-outline btn-sm btn-delete-customer" data-id="${safeId}" data-phone="${esc(cust.phone || '')}" data-name="${safeName}" style="color: #dc2626; border-color: #fecaca;">Remove</button>
                </div>
            `;
            cardsEl.appendChild(card);
        }
    });

    document.querySelectorAll('.btn-reset-cust-pw').forEach(btn => {
        btn.addEventListener('click', async function () {
            const id = this.getAttribute('data-id');
            const phone = this.getAttribute('data-phone');
            const name = this.getAttribute('data-name');
            const np = prompt(`Enter new password for ${name} (${phone}) [min. 8 characters]:`);
            if (!np) return;
            const res = await LaundryStore.adminResetCustomerPassword(id, phone, np);
            showAdminToast(res.message);
        });
    });

    document.querySelectorAll('.btn-delete-customer').forEach(btn => {
        btn.addEventListener('click', function () {
            const id = this.getAttribute('data-id');
            const phone = this.getAttribute('data-phone');
            const name = this.getAttribute('data-name');
            if (confirm(`Remove customer "${name}" (${phone || id}) from Customer Records & Registered Accounts?`)) {
                LaundryStore.deleteCustomer(id, phone);
                renderCustomersTable();
                showAdminToast(`Removed customer ${name}.`);
            }
        });
    });
}

/**
 * MANAGER / ADMIN USER SESSION & NAVBAR BADGE
 */
function initAdminSession() {
    const user = LaundryStore.getCurrentUser();
    if (!user) return;

    const nameElem = document.getElementById('admin-user-name');
    const roleElem = document.getElementById('admin-user-role');
    const initialsElem = document.getElementById('admin-user-initials');
    const logoutBtn = document.getElementById('btn-admin-logout');

    const displayName = user.fullName || user.name || user.username;
    if (nameElem) nameElem.innerText = displayName;
    if (roleElem) {
        roleElem.innerText = (user.role || 'admin').toUpperCase();
        roleElem.className = `role-pill ${user.role || 'admin'}`;
    }
    if (initialsElem) {
        const rawName = displayName.trim();
        const parts = rawName.split(/\s+/);
        const initials = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : rawName.substring(0, 2).toUpperCase();
        initialsElem.innerText = initials;
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (confirm(`Log out of manager executive session (${displayName})?`)) {
                LaundryStore.logout();
            }
        });
    }
}

/**
 * EMPLOYEE & STAFF ACCOUNTS (RBAC)
 */
function renderEmployeesTable() {
    const tableBody = document.getElementById('admin-employees-tbody');
    const cardsEl = document.getElementById('admin-employees-cards');
    if (!tableBody) return;
    const esc = LaundryStore.escapeHtml ? LaundryStore.escapeHtml : (s => String(s || ''));

    const users = LaundryStore.getUsers();
    const currentUser = LaundryStore.getCurrentUser();
    tableBody.innerHTML = '';
    if (cardsEl) cardsEl.innerHTML = '';

    users.forEach(u => {
        const isCurrent = currentUser && currentUser.id === u.id;
        const dateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Initial';
        const roleBadgeClass = u.role === 'admin' ? 'role-pill admin' : 'role-pill staff';
        const roleLabel = u.role === 'admin' ? 'Station Supervisor' : 'Cashier / POS Staff';
        const safeName = esc(u.fullName);
        const safeUsername = esc(u.username);
        const safeEmail = esc(u.email || (u.username + '@aquartlaundry.ph'));
        const safeId = esc(u.id);

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div style="font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 0.4rem;">
                    <span>${safeName}</span>
                    ${isCurrent ? '<span style="font-size: 0.65rem; background: #e0f2fe; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-weight: 700;">YOU</span>' : ''}
                </div>
                <div style="font-size: 0.75rem; color: #94a3b8;">${safeId}</div>
            </td>
            <td>
                <code style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; color: #0f172a; font-weight: 600;">${safeUsername}</code>
            </td>
            <td>
                <span class="${roleBadgeClass}">${roleLabel}</span>
            </td>
            <td>
                <span style="font-size: 0.82rem; color: #475569;">${safeEmail}</span>
            </td>
            <td>
                <span style="font-size: 0.8rem; color: #64748b;">${dateStr}</span>
            </td>
            <td>
                <div style="display: flex; gap: 0.35rem; flex-wrap: wrap; align-items: center;">
                    <button type="button" class="btn btn-outline btn-sm btn-reset-emp-pw" data-user-id="${safeId}" data-name="${safeName}" style="color: #1d4ed8; border-color: #bfdbfe; font-size: 0.75rem; padding: 3px 8px;">Reset PW</button>
                    ${isCurrent ? '<span style="font-size: 0.75rem; color: #94a3b8; font-style: italic;">Active Session</span>' : `
                        <button type="button" class="btn btn-outline btn-sm btn-delete-emp" data-user-id="${safeId}" data-name="${safeName}" style="color: #dc2626; border-color: #fecaca; font-size: 0.75rem; padding: 3px 8px;">
                            Remove
                        </button>
                    `}
                </div>
            </td>
        `;
        tableBody.appendChild(tr);

        if (cardsEl) {
            const card = document.createElement('div');
            card.className = 'admin-mobile-card';
            card.innerHTML = `
                <div class="admin-mobile-card-top">
                    <div>
                        <div style="font-weight: 700; color: #0f172a;">${safeName} ${isCurrent ? '<span style="font-size:0.65rem;background:#e0f2fe;color:#0284c7;padding:1px 5px;border-radius:4px;">YOU</span>' : ''}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">@${safeUsername} • ${safeEmail}</div>
                    </div>
                    <span class="${roleBadgeClass}">${roleLabel}</span>
                </div>
                <div style="font-size: 0.74rem; color: #94a3b8; margin: 0.3rem 0 0.6rem;">Created: ${dateStr}</div>
                <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                    <button type="button" class="btn btn-outline btn-sm btn-reset-emp-pw" data-user-id="${safeId}" data-name="${safeName}" style="color: #1d4ed8; border-color: #bfdbfe;">Reset PW</button>
                    ${isCurrent ? '' : `<button type="button" class="btn btn-outline btn-sm btn-delete-emp" data-user-id="${safeId}" data-name="${safeName}" style="color: #dc2626; border-color: #fecaca;">Remove</button>`}
                </div>
            `;
            cardsEl.appendChild(card);
        }
    });

    document.querySelectorAll('.btn-reset-emp-pw').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.getAttribute('data-user-id');
            const name = this.getAttribute('data-name');
            const np = prompt(`Enter new password for ${name} (min. 8 characters):`);
            if (!np) return;
            const res = LaundryStore.adminResetEmployeePassword(userId, np);
            showAdminToast(res.message);
        });
    });

    // Wire delete buttons
    document.querySelectorAll('.btn-delete-emp').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.getAttribute('data-user-id');
            const name = this.getAttribute('data-name');
            if (confirm(`Remove employee account for "${name}"? They will no longer be able to log in.`)) {
                const res = LaundryStore.deleteEmployeeAccount(userId);
                if (res.success) {
                    showAdminToast(`Staff account for ${name} removed.`);
                    renderEmployeesTable();
                } else {
                    alert(res.message);
                }
            }
        });
    });
}

function initAddEmployeeModal() {
    const modal = document.getElementById('add-employee-modal');
    const openBtn = document.getElementById('btn-open-add-employee');
    const closeBtn = document.getElementById('btn-close-employee-modal');
    const form = document.getElementById('add-employee-form');

    if (!modal || !form) return;

    if (openBtn) {
        openBtn.addEventListener('click', () => {
            form.reset();
            modal.classList.add('active');
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.classList.remove('active');
        });
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();

        const fn = document.getElementById('emp-fullname').value.trim();
        const un = document.getElementById('emp-username').value.trim();
        const role = document.getElementById('emp-role').value;
        const pass = document.getElementById('emp-password').value;
        const email = document.getElementById('emp-email').value.trim();

        const result = LaundryStore.createEmployeeAccount({
            fullName: fn,
            username: un,
            role: role,
            password: pass,
            email: email
        });

        if (result.success) {
            modal.classList.remove('active');
            showAdminToast(`Account created for ${result.user.fullName} (${result.user.role.toUpperCase()})!`);
            renderEmployeesTable();
        } else {
            alert(result.message);
        }
    });
}

function renderFeedbacksSection() {
    const analytics = (typeof LaundryStore.getFeedbackAnalytics === 'function')
        ? LaundryStore.getFeedbackAnalytics()
        : { averageRating: 0, totalCount: 0, ratingBreakdown: {}, recentFeedbacks: [] };

    const avgElem = document.getElementById('feedback-avg-score');
    if (avgElem) avgElem.innerText = (analytics.totalCount > 0) ? analytics.averageRating.toFixed(1) : 'N/A';

    const totalElem = document.getElementById('feedback-total-count');
    if (totalElem) totalElem.innerText = analytics.totalCount;

    const count5 = document.getElementById('feedback-count-5');
    if (count5) count5.innerText = analytics.ratingBreakdown[5] || 0;

    const count4 = document.getElementById('feedback-count-4');
    if (count4) count4.innerText = analytics.ratingBreakdown[4] || 0;

    const countLow = document.getElementById('feedback-count-low');
    if (countLow) {
        const lowSum = (analytics.ratingBreakdown[1] || 0) + (analytics.ratingBreakdown[2] || 0) + (analytics.ratingBreakdown[3] || 0);
        countLow.innerText = lowSum;
    }

    const tbody = document.getElementById('admin-feedbacks-tbody');
    const cardsEl = document.getElementById('admin-feedbacks-cards');
    if (!tbody) return;
    const esc = LaundryStore.escapeHtml ? LaundryStore.escapeHtml : (s => String(s || ''));

    const list = LaundryStore.getFeedbacks();
    if (!list || list.length === 0) {
        const emptyMsg = 'No customer ratings or reviews submitted yet.';
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem; color: #64748b;">${emptyMsg}</td></tr>`;
        if (cardsEl) cardsEl.innerHTML = `<div class="admin-mobile-empty">${emptyMsg}</div>`;
        return;
    }

    tbody.innerHTML = '';
    if (cardsEl) cardsEl.innerHTML = '';
    list.forEach(fb => {
        const tr = document.createElement('tr');
        const starsHtml = '★'.repeat(fb.rating || 5) + '☆'.repeat(Math.max(0, 5 - (fb.rating || 5)));
        const starColor = (fb.rating >= 4) ? '#f59e0b' : ((fb.rating === 3) ? '#0284c7' : '#ef4444');
        const dateStr = fb.submittedAt ? new Date(fb.submittedAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--';
        const safeName = esc(fb.customerName || 'Customer');
        const safeComment = fb.comment ? `<em>"${esc(fb.comment)}"</em>` : '<span style="color: #94a3b8;">No written comment</span>';

        tr.innerHTML = `
            <td style="font-family: monospace; font-weight: 700; color: #0284c7;">
                ${esc(fb.orderId || 'Direct')}
            </td>
            <td>
                <strong style="color: #0f172a;">${safeName}</strong>
                ${fb.customerPhone ? `<div style="font-size: 0.75rem; color: #64748b;">${esc(fb.customerPhone)}</div>` : ''}
            </td>
            <td style="font-size: 0.85rem; color: #475569;">
                ${esc(fb.serviceName || 'General Laundry')}
            </td>
            <td>
                <div style="color: ${starColor}; font-size: 1.1rem; letter-spacing: 2px;">${starsHtml}</div>
                <div style="font-size: 0.72rem; font-weight: 700; color: ${starColor};">${fb.rating} of 5 Stars</div>
            </td>
            <td style="max-width: 280px; font-size: 0.82rem; color: #334155;">
                ${safeComment}
            </td>
            <td style="font-size: 0.78rem; color: #64748b;">
                ${dateStr}
            </td>
        `;
        tbody.appendChild(tr);

        if (cardsEl) {
            const card = document.createElement('div');
            card.className = 'admin-mobile-card';
            card.innerHTML = `
                <div class="admin-mobile-card-top">
                    <div>
                        <div style="font-weight: 700; color: #0f172a;">${safeName}</div>
                        <div style="font-size: 0.74rem; font-family: monospace; color: #0284c7;">${esc(fb.orderId || 'Direct')} • ${esc(fb.serviceName || 'Laundry')}</div>
                    </div>
                    <div style="text-align: right; color: ${starColor}; font-size: 0.95rem;">${starsHtml}</div>
                </div>
                <div style="font-size: 0.82rem; color: #334155; margin: 0.45rem 0;">${safeComment}</div>
                <div style="font-size: 0.72rem; color: #94a3b8;">${dateStr}</div>
            `;
            cardsEl.appendChild(card);
        }
    });
}

function showAdminToast(msg) {
    if (typeof showToast === 'function') {
        showToast(msg);
    } else {
        let toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg> <span>${msg}</span>`;
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3500);
    }
}

function initAddInventoryModal() {
    const modal = document.getElementById('add-inv-modal');
    const openBtn = document.getElementById('btn-open-add-inv');
    const closeBtn = document.getElementById('btn-close-add-inv');
    const form = document.getElementById('add-inv-form');
    if (!modal || !form) return;

    if (openBtn) openBtn.addEventListener('click', () => modal.classList.add('active'));
    if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('active'));

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('new-inv-name').value;
        const category = document.getElementById('new-inv-category').value;
        const unit = document.getElementById('new-inv-unit').value;
        const stock = document.getElementById('new-inv-stock').value;
        const minStock = document.getElementById('new-inv-min').value;
        LaundryStore.addInventoryItem({ name, category, unit, stock, minStock });
        modal.classList.remove('active');
        form.reset();
        renderAdminDashboard();
        showAdminToast(`Added "${name}" to inventory!`);
    });
}

function initStationSettingsForm() {
    const form = document.getElementById('station-settings-form');
    if (!form || !LaundryStore.getStationSettings) return;

    const s = LaundryStore.getStationSettings();
    const addrEl = document.getElementById('set-station-address');
    const phoneEl = document.getElementById('set-station-phone');
    const wdfEl = document.getElementById('set-price-wdf');
    const wdpEl = document.getElementById('set-price-wdp');
    const dcEl = document.getElementById('set-price-dc');
    const hcEl = document.getElementById('set-price-hc');
    const fabEl = document.getElementById('set-addon-fabcon');
    const blEl = document.getElementById('set-addon-bleach');
    const rushEl = document.getElementById('set-addon-rush');
    const bagEl = document.getElementById('set-addon-ecobag');
    const delEl = document.getElementById('set-addon-delivery');

    if (addrEl) addrEl.value = s.address || '';
    if (phoneEl) phoneEl.value = s.phone || '';
    if (wdfEl) wdfEl.value = s.prices['wash-dry-fold'] || 35;
    if (wdpEl) wdpEl.value = s.prices['wash-dry-press'] || 55;
    if (dcEl) dcEl.value = s.prices['dry-cleaning'] || 120;
    if (hcEl) hcEl.value = s.prices['heavy-comforter'] || 65;
    if (fabEl) fabEl.value = (s.addons && s.addons.fabcon != null) ? s.addons.fabcon : 20;
    if (blEl) blEl.value = (s.addons && s.addons.bleach != null) ? s.addons.bleach : 25;
    if (rushEl) rushEl.value = (s.addons && s.addons.rush != null) ? s.addons.rush : 50;
    if (bagEl) bagEl.value = (s.addons && s.addons.ecobag != null) ? s.addons.ecobag : 25;
    if (delEl) delEl.value = (s.addons && s.addons.delivery != null) ? s.addons.delivery : 50;

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        LaundryStore.saveStationSettings({
            address: addrEl.value,
            phone: phoneEl.value,
            prices: {
                'wash-dry-fold': Number(wdfEl.value) || 35,
                'wash-dry-press': Number(wdpEl.value) || 55,
                'dry-cleaning': Number(dcEl.value) || 120,
                'heavy-comforter': Number(hcEl.value) || 65
            },
            addons: {
                fabcon: Number(fabEl.value) || 0,
                bleach: Number(blEl.value) || 0,
                rush: Number(rushEl.value) || 0,
                ecobag: Number(bagEl.value) || 0,
                delivery: Number(delEl.value) || 0
            }
        });
        showAdminToast('Station address, phone, and service prices updated!');
    });
}

// P3: Back-to-top button visibility & sticky section nav active state
(function initAdminScrollHelpers() {
    const backBtn = document.getElementById('btn-back-to-top');
    const chips = Array.from(document.querySelectorAll('.admin-nav-chip'));
    if (!backBtn && chips.length === 0) return;

    window.addEventListener('scroll', () => {
        if (backBtn) {
            backBtn.classList.toggle('visible', window.scrollY > 360);
        }
        if (chips.length > 0) {
            let activeHref = '#sec-overview';
            chips.forEach(c => {
                const href = c.getAttribute('href');
                const target = href ? document.querySelector(href) : null;
                if (target && target.getBoundingClientRect().top <= 160) {
                    activeHref = href;
                }
            });
            chips.forEach(c => c.classList.toggle('active', c.getAttribute('href') === activeHref));
        }
    }, { passive: true });
})();
