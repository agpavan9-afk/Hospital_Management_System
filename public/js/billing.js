let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadBills();
  loadPatientDropdown();
  document.getElementById('btnCreateBill').addEventListener('click', openCreateModal);
  document.getElementById('saveBillBtn').addEventListener('click', saveBill);
  document.getElementById('savePaymentBtn').addEventListener('click', savePayment);
  document.getElementById('addItemBtn').addEventListener('click', addLineItem);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadBills(); }));
  document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; loadBills(); });
  document.getElementById('discount').addEventListener('input', recalcTotals);
  document.getElementById('tax').addEventListener('input', recalcTotals);
});

async function loadPatientDropdown() {
  try {
    const res = await apiRequest('/patients?limit=200&status=active');
    const sel = document.getElementById('billPatient');
    sel.innerHTML = '<option value="">Select Billed Patient</option>';
    res.data.forEach(p => sel.innerHTML += `<option value="${p._id}">${p.firstName} ${p.lastName} (${p.patientId})</option>`);
  } catch (e) {}
}

async function loadBills(page = currentPage) {
  currentPage = page;
  const params = new URLSearchParams({ page, limit: 10 });
  const status = document.getElementById('statusFilter').value;
  const search = document.getElementById('searchInput')?.value;
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  try {
    const res = await apiRequest(`/billing?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadBills);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(bills) {
  const tb = document.getElementById('billsTable');
  if (!bills.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="8" class="empty-state">
          <div class="empty-icon"><i class="ri-file-text-line"></i></div>
          <p>No invoices found</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = bills.map(b => {
    const pName = `${b.patient?.firstName || ''} ${b.patient?.lastName || ''}`.trim() || 'Patient';
    const balance = (b.netAmount || 0) - (b.paidAmount || 0);
    return `
      <tr>
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${b.billId}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center">
            ${getAvatar(pName)}
            <div>
              <div class="cell-main">${pName}</div>
              <div class="cell-sub">${b.patient?.phone || b.patient?.patientId || '-'}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="fw-700">${formatDate(b.createdAt)}</span>
        </td>
        <td>
          <span class="fw-700" style="color:var(--text-main)">${formatCurrency(b.netAmount)}</span>
        </td>
        <td>
          <span class="fw-600 text-success">${formatCurrency(b.paidAmount)}</span>
        </td>
        <td>
          <span class="${balance > 0 ? 'text-danger fw-700' : 'text-success fw-600'}">
            ${formatCurrency(balance)}
          </span>
        </td>
        <td>${badge(b.status)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="viewBill('${b._id}')" title="View / Print Invoice">
              <i class="ri-file-paper-2-line text-primary"></i>
            </button>
            ${b.status !== 'Paid' ? `
            <button class="btn btn-secondary btn-sm btn-icon" onclick="openPayment('${b._id}','${b.billId}',${b.netAmount},${b.paidAmount})" title="Record Payment Receipt">
              <i class="ri-bank-card-line text-success"></i>
            </button>` : ''}
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editBill('${b._id}')" title="Edit Invoice Details">
              <i class="ri-edit-line text-warning"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openCreateModal() {
  editingId = null;
  document.getElementById('billModalTitle').innerHTML = '<i class="ri-file-add-line text-primary"></i> Generate New Patient Invoice';
  document.getElementById('billForm').reset();
  document.getElementById('billId').value = '';
  document.getElementById('lineItems').innerHTML = '';
  addLineItem();
  recalcTotals();
  openModal('billModal');
}

function addLineItem() {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="form-control li-desc" placeholder="Service / Item description" required></td>
    <td>
      <select class="form-control li-cat">
        <option>Consultation</option>
        <option>Medicine</option>
        <option>Lab Test</option>
        <option>Room Charges</option>
        <option>Surgery</option>
        <option>Other</option>
      </select>
    </td>
    <td><input type="number" class="form-control li-qty" value="1" min="1" style="width:70px"></td>
    <td><input type="number" class="form-control li-price" placeholder="0.00" min="0" step="0.01" style="width:110px"></td>
    <td class="li-amount text-right fw-700" style="padding-right:0.75rem">$0.00</td>
    <td><button type="button" class="line-item-remove" onclick="this.closest('tr').remove();recalcTotals()" title="Remove item"><i class="ri-close-line"></i></button></td>`;
  document.getElementById('lineItems').appendChild(tr);
  tr.querySelectorAll('.li-qty, .li-price').forEach(el => el.addEventListener('input', recalcTotals));
}

function recalcTotals() {
  let subtotal = 0;
  document.querySelectorAll('#lineItems tr').forEach(tr => {
    const qty = parseFloat(tr.querySelector('.li-qty')?.value) || 0;
    const price = parseFloat(tr.querySelector('.li-price')?.value) || 0;
    const amount = qty * price;
    const amEl = tr.querySelector('.li-amount');
    if (amEl) amEl.textContent = formatCurrency(amount);
    subtotal += amount;
  });
  document.getElementById('subtotalDisplay').textContent = formatCurrency(subtotal);
  const discount = parseFloat(document.getElementById('discount').value) || 0;
  const tax = parseFloat(document.getElementById('tax').value) || 0;
  document.getElementById('netDisplay').textContent = formatCurrency(Math.max(0, subtotal - discount + tax));
}

async function saveBill() {
  const items = Array.from(document.querySelectorAll('#lineItems tr')).map(tr => ({
    description: tr.querySelector('.li-desc')?.value.trim(),
    category: tr.querySelector('.li-cat')?.value,
    quantity: parseInt(tr.querySelector('.li-qty')?.value) || 1,
    unitPrice: parseFloat(tr.querySelector('.li-price')?.value) || 0,
    amount: (parseInt(tr.querySelector('.li-qty')?.value) || 1) * (parseFloat(tr.querySelector('.li-price')?.value) || 0)
  })).filter(i => i.description);

  if (!document.getElementById('billPatient').value) {
    showNotification('Please select a patient', 'warning');
    return;
  }
  if (!items.length) {
    showNotification('Please add at least one billed charge line', 'warning');
    return;
  }

  const body = {
    patient: document.getElementById('billPatient').value,
    items,
    discount: parseFloat(document.getElementById('discount').value) || 0,
    tax: parseFloat(document.getElementById('tax').value) || 0
  };

  try {
    if (editingId) {
      await apiRequest(`/billing/${editingId}`, { method: 'PUT', body });
      showNotification('Invoice updated successfully', 'success');
    } else {
      await apiRequest('/billing', { method: 'POST', body });
      showNotification('Invoice generated successfully', 'success');
    }
    closeModal('billModal');
    loadBills();
  } catch (err) { showNotification(err.message, 'error'); }
}

async function editBill(id) {
  try {
    const b = await apiRequest(`/billing/${id}`);
    editingId = id;
    document.getElementById('billModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Edit Invoice (${b.billId})`;
    document.getElementById('billId').value = id;
    document.getElementById('billPatient').value = b.patient?._id || '';
    document.getElementById('lineItems').innerHTML = '';
    (b.items || []).forEach(item => {
      addLineItem();
      const rows = document.querySelectorAll('#lineItems tr');
      const tr = rows[rows.length - 1];
      tr.querySelector('.li-desc').value = item.description;
      tr.querySelector('.li-cat').value = item.category;
      tr.querySelector('.li-qty').value = item.quantity;
      tr.querySelector('.li-price').value = item.unitPrice;
    });
    document.getElementById('discount').value = b.discount || 0;
    document.getElementById('tax').value = b.tax || 0;
    recalcTotals();
    openModal('billModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function viewBill(id) {
  try {
    const b = await apiRequest(`/billing/${id}`);
    const balance = b.netAmount - b.paidAmount;
    
    document.getElementById('viewBillBody').innerHTML = `
      <div style="border-bottom:2px solid var(--primary);padding-bottom:1.25rem;margin-bottom:1.5rem">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <h2 style="font-size:1.45rem;font-weight:800;color:var(--text-main)">CarePoint Health System</h2>
            <p class="text-muted text-sm">Official Patient Billing Statement</p>
          </div>
          <div class="text-right">
            <span style="font-family:monospace;font-size:1.25rem;font-weight:800;color:var(--primary)">${b.billId}</span>
            <div class="text-muted text-sm">${formatDate(b.createdAt)}</div>
            <div style="margin-top:0.35rem">${badge(b.status)}</div>
          </div>
        </div>
      </div>

      <div class="detail-grid mb-2">
        <div class="detail-item">
          <div class="detail-label">Billed Patient</div>
          <div class="detail-value fw-700">${b.patient?.firstName} ${b.patient?.lastName} (${b.patient?.patientId || '-'})</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Contact Phone</div>
          <div class="detail-value">${b.patient?.phone || 'N/A'}</div>
        </div>
        <div class="detail-item detail-full">
          <div class="detail-label">Billing Address</div>
          <div class="detail-value">${[b.patient?.address?.street, b.patient?.address?.city, b.patient?.address?.state, b.patient?.address?.zipCode].filter(Boolean).join(', ') || 'N/A'}</div>
        </div>
      </div>

      <div style="border:1px solid var(--border-subtle);border-radius:var(--radius-lg);overflow:hidden;margin:1.25rem 0">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc">
              <th style="padding:0.75rem 1rem">Service / Item Description</th>
              <th style="padding:0.75rem 1rem">Category</th>
              <th style="padding:0.75rem 1rem;text-align:right">Qty</th>
              <th style="padding:0.75rem 1rem;text-align:right">Rate</th>
              <th style="padding:0.75rem 1rem;text-align:right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${(b.items || []).map(i => `
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:0.75rem 1rem;font-weight:600">${i.description}</td>
                <td style="padding:0.75rem 1rem"><span class="badge" style="background:#f1f5f9;color:#475569">${i.category}</span></td>
                <td style="padding:0.75rem 1rem;text-align:right">${i.quantity}</td>
                <td style="padding:0.75rem 1rem;text-align:right">${formatCurrency(i.unitPrice)}</td>
                <td style="padding:0.75rem 1rem;text-align:right;font-weight:700">${formatCurrency(i.amount)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div style="display:flex;justify-content:flex-end">
        <div style="width:280px;background:#f8fafc;padding:1.25rem;border-radius:var(--radius-lg);border:1px solid var(--border-subtle)">
          <div class="totals-row"><span>Gross Subtotal:</span><span class="fw-700">${formatCurrency(b.totalAmount)}</span></div>
          ${b.discount ? `<div class="totals-row"><span>Discount:</span><span class="text-danger fw-600">-${formatCurrency(b.discount)}</span></div>` : ''}
          ${b.tax ? `<div class="totals-row"><span>Applicable Tax:</span><span class="fw-600">+${formatCurrency(b.tax)}</span></div>` : ''}
          <div class="totals-row total"><span>Net Invoiced:</span><span style="color:var(--primary)">${formatCurrency(b.netAmount)}</span></div>
          <div class="totals-row mt-1"><span>Amount Paid:</span><span class="text-success fw-700">${formatCurrency(b.paidAmount)}</span></div>
          <div class="totals-row"><span>Balance Remaining:</span><span class="${balance > 0 ? 'text-danger fw-700' : 'text-success fw-700'}">${formatCurrency(balance)}</span></div>
        </div>
      </div>

      ${b.paymentMethod ? `
        <div class="form-section mt-2" style="background:#f0fdf4;border-color:#bbf7d0">
          <div style="font-size:0.85rem;color:#15803d;font-weight:600">
            <i class="ri-checkbox-circle-fill"></i> Last Payment Receipt: ${formatCurrency(b.paidAmount)} via <strong>${b.paymentMethod}</strong> on ${formatDate(b.paymentDate)}
          </div>
        </div>` : ''}
    `;
    openModal('viewBillModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

function openPayment(id, billId, netAmount, paidAmount) {
  document.getElementById('payBillId').value = id;
  const balance = netAmount - paidAmount;
  document.getElementById('payBillInfo').innerHTML = `
    <div style="background:#f8fafc;padding:0.85rem;border-radius:var(--radius-md);border:1px solid var(--border-subtle)">
      <div class="cell-sub">INVOICE REFERENCE</div>
      <div class="fw-700" style="font-size:1.1rem;color:var(--primary);margin-top:0.15rem">${billId}</div>
      <div style="margin-top:0.4rem;font-size:0.9rem">Outstanding Balance: <span class="text-danger fw-700">${formatCurrency(balance)}</span></div>
    </div>`;
  document.getElementById('payAmount').value = balance.toFixed(2);
  document.getElementById('payMethod').value = 'Cash';
  openModal('paymentModal');
}

async function savePayment() {
  const id = document.getElementById('payBillId').value;
  const amount = parseFloat(document.getElementById('payAmount').value);
  const paymentMethod = document.getElementById('payMethod').value;
  if (!amount || amount <= 0) {
    showNotification('Please enter a valid payment amount', 'warning');
    return;
  }
  if (!paymentMethod) {
    showNotification('Please choose a payment settlement method', 'warning');
    return;
  }
  try {
    await apiRequest(`/billing/${id}/payment`, { method: 'PATCH', body: { amount, paymentMethod } });
    showNotification('Payment successfully processed and receipt recorded', 'success');
    closeModal('paymentModal');
    loadBills();
  } catch (err) { showNotification(err.message, 'error'); }
}
