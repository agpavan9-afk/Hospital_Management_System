let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadMedicines();
  document.getElementById('btnAddMed').addEventListener('click', openAddModal);
  document.getElementById('saveMedBtn').addEventListener('click', saveMedicine);
  document.getElementById('saveStockBtn').addEventListener('click', saveStock);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadMedicines(); }));
  document.getElementById('categoryFilter').addEventListener('change', () => { currentPage = 1; loadMedicines(); });
  document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; loadMedicines(); });
});

async function loadMedicines(page = currentPage) {
  currentPage = page;
  const params = new URLSearchParams({ page, limit: 10 });
  const s = document.getElementById('searchInput').value;
  const c = document.getElementById('categoryFilter').value;
  const st = document.getElementById('statusFilter').value;
  if (s) params.set('search', s);
  if (c) params.set('category', c);
  if (st) params.set('status', st);
  try {
    const res = await apiRequest(`/medicines?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadMedicines);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(meds) {
  const tb = document.getElementById('medsTable');
  if (!meds.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="9" class="empty-state">
          <div class="empty-icon"><i class="ri-medicine-bottle-line"></i></div>
          <p>No inventory records found</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = meds.map(m => {
    const lowStock = m.stockQuantity <= m.reorderLevel && m.status === 'Available';
    return `
      <tr class="${lowStock ? 'low-stock-row' : ''}">
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${m.medicineId}</span>
        </td>
        <td>
          <div class="cell-main">${m.name}</div>
          <div class="cell-sub">${m.genericName ? `${m.genericName}` : 'Brand formulation'}</div>
        </td>
        <td>
          <span class="badge" style="background:#f1f5f9;color:var(--text-main);border:1px solid #cbd5e1">
            ${m.category}
          </span>
        </td>
        <td><span class="text-muted fw-600">${m.manufacturer || 'General'}</span></td>
        <td><span class="fw-700 text-success">${formatCurrency(m.unitPrice)}</span></td>
        <td>
          <span class="fw-700 ${lowStock ? 'text-warning' : ''}">
            ${m.stockQuantity} ${lowStock ? '<i class="ri-alert-fill" title="Low stock threshold reached"></i>' : ''}
          </span>
        </td>
        <td><span class="text-muted fw-600">${m.reorderLevel}</span></td>
        <td>${badge(m.status)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editMed('${m._id}')" title="Edit Medicine Specs">
              <i class="ri-edit-line text-warning"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="openStock('${m._id}','${m.name}')" title="Adjust / Receive Stock">
              <i class="ri-archive-line text-success"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="deleteMed('${m._id}','${m.name}')" title="Discontinue Medicine">
              <i class="ri-delete-bin-line text-danger"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openAddModal() {
  editingId = null;
  document.getElementById('medModalTitle').innerHTML = '<i class="ri-capsule-line text-primary"></i> Register New Pharmaceutical';
  document.getElementById('medForm').reset();
  document.getElementById('medId').value = '';
  openModal('medModal');
}

async function editMed(id) {
  try {
    const m = await apiRequest(`/medicines/${id}`);
    editingId = id;
    document.getElementById('medModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Edit Medicine (${m.name})`;
    document.getElementById('medId').value = id;
    document.getElementById('medName').value = m.name || '';
    document.getElementById('genericName').value = m.genericName || '';
    document.getElementById('category').value = m.category || '';
    document.getElementById('manufacturer').value = m.manufacturer || '';
    document.getElementById('unitPrice').value = m.unitPrice || '';
    document.getElementById('stockQuantity').value = m.stockQuantity || 0;
    document.getElementById('reorderLevel').value = m.reorderLevel || 50;
    document.getElementById('expiryDate').value = m.expiryDate ? m.expiryDate.split('T')[0] : '';
    document.getElementById('batchNumber').value = m.batchNumber || '';
    document.getElementById('requiresPrescription').value = m.requiresPrescription ? 'true' : 'false';
    document.getElementById('description').value = m.description || '';
    openModal('medModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function saveMedicine() {
  const body = {
    name: document.getElementById('medName').value.trim(),
    genericName: document.getElementById('genericName').value.trim(),
    category: document.getElementById('category').value,
    manufacturer: document.getElementById('manufacturer').value.trim(),
    unitPrice: parseFloat(document.getElementById('unitPrice').value),
    stockQuantity: parseInt(document.getElementById('stockQuantity').value),
    reorderLevel: parseInt(document.getElementById('reorderLevel').value),
    expiryDate: document.getElementById('expiryDate').value || undefined,
    batchNumber: document.getElementById('batchNumber').value.trim(),
    requiresPrescription: document.getElementById('requiresPrescription').value === 'true',
    description: document.getElementById('description').value.trim()
  };

  if (!body.name || !body.category || isNaN(body.unitPrice)) {
    showNotification('Please fill in required fields (Name, Category, Unit Price)', 'warning');
    return;
  }

  try {
    if (editingId) {
      await apiRequest(`/medicines/${editingId}`, { method: 'PUT', body });
      showNotification('Medicine record updated', 'success');
    } else {
      await apiRequest('/medicines', { method: 'POST', body });
      showNotification('Medicine added to formulary', 'success');
    }
    closeModal('medModal');
    loadMedicines();
  } catch (err) { showNotification(err.message, 'error'); }
}

function openStock(id, name) {
  document.getElementById('stockMedId').value = id;
  document.getElementById('stockMedName').textContent = name;
  document.getElementById('stockQty').value = 1;
  document.querySelector('input[name="stockOp"][value="add"]').checked = true;
  openModal('stockModal');
}

async function saveStock() {
  const id = document.getElementById('stockMedId').value;
  const quantity = parseInt(document.getElementById('stockQty').value);
  const operation = document.querySelector('input[name="stockOp"]:checked').value;
  if (!quantity || quantity < 1) {
    showNotification('Please enter a positive quantity count', 'warning');
    return;
  }
  try {
    await apiRequest(`/medicines/${id}/stock`, { method: 'PATCH', body: { quantity, operation } });
    showNotification(`Stock inventory successfully updated (${operation === 'add' ? '+' : '-'}${quantity})`, 'success');
    closeModal('stockModal');
    loadMedicines();
  } catch (err) { showNotification(err.message, 'error'); }
}

async function deleteMed(id, name) {
  if (!confirm(`Are you sure you want to discontinue "${name}"?`)) return;
  try {
    await apiRequest(`/medicines/${id}`, { method: 'DELETE' });
    showNotification('Medicine status set to discontinued', 'success');
    loadMedicines();
  } catch (err) { showNotification(err.message, 'error'); }
}
