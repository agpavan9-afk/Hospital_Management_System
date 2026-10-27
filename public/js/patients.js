let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadPatients();

  document.getElementById('btnAddPatient').addEventListener('click', () => openAddModal());
  document.getElementById('savePatientBtn').addEventListener('click', savePatient);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadPatients(); }));
  document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; loadPatients(); });
});

async function loadPatients(page = currentPage) {
  currentPage = page;
  const search = document.getElementById('searchInput').value;
  const status = document.getElementById('statusFilter').value;
  const params = new URLSearchParams({ page, limit: 10 });
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  try {
    const res = await apiRequest(`/patients?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadPatients);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(patients) {
  const tb = document.getElementById('patientsTable');
  if (!patients.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="8" class="empty-state">
          <div class="empty-icon"><i class="ri-user-unfollow-line"></i></div>
          <p>No patient records found</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = patients.map(p => {
    const fullName = `${p.firstName} ${p.lastName}`;
    return `
      <tr>
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${p.patientId}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center">
            ${getAvatar(fullName)}
            <div>
              <div class="cell-main">${fullName}</div>
              <div class="cell-sub">${p.email || 'No email provided'}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="fw-700">${calcAge(p.dateOfBirth)} yrs</span>
          <div class="cell-sub">${formatDate(p.dateOfBirth)}</div>
        </td>
        <td><span class="fw-600">${p.gender}</span></td>
        <td><i class="ri-phone-line text-muted"></i> ${p.phone}</td>
        <td>
          <span class="badge" style="background:#f1f5f9;color:var(--text-main);font-weight:700;border:1px solid #cbd5e1">
            ${p.bloodGroup || 'Unknown'}
          </span>
        </td>
        <td>${badge(p.status)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="viewPatient('${p._id}')" title="View Patient Details">
              <i class="ri-eye-line text-primary"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editPatient('${p._id}')" title="Edit Patient Info">
              <i class="ri-edit-line text-warning"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="deletePatient('${p._id}','${fullName}')" title="Deactivate Patient">
              <i class="ri-delete-bin-line text-danger"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openAddModal() {
  editingId = null;
  document.getElementById('patientModalTitle').innerHTML = '<i class="ri-user-add-line text-primary"></i> Register New Patient';
  document.getElementById('patientForm').reset();
  document.getElementById('patientId').value = '';
  openModal('patientModal');
}

async function editPatient(id) {
  try {
    const p = await apiRequest(`/patients/${id}`);
    editingId = id;
    document.getElementById('patientModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Edit Patient (${p.patientId})`;
    document.getElementById('patientId').value = id;
    document.getElementById('firstName').value = p.firstName || '';
    document.getElementById('lastName').value = p.lastName || '';
    document.getElementById('dateOfBirth').value = p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '';
    document.getElementById('gender').value = p.gender || '';
    document.getElementById('bloodGroup').value = p.bloodGroup || '';
    document.getElementById('phone').value = p.phone || '';
    document.getElementById('email').value = p.email || '';
    document.getElementById('street').value = p.address?.street || '';
    document.getElementById('city').value = p.address?.city || '';
    document.getElementById('state').value = p.address?.state || '';
    document.getElementById('zipCode').value = p.address?.zipCode || '';
    document.getElementById('ecName').value = p.emergencyContact?.name || '';
    document.getElementById('ecRelationship').value = p.emergencyContact?.relationship || '';
    document.getElementById('ecPhone').value = p.emergencyContact?.phone || '';
    document.getElementById('allergies').value = (p.medicalInfo?.allergies || []).join(', ');
    document.getElementById('chronicConditions').value = (p.medicalInfo?.chronicConditions || []).join(', ');
    document.getElementById('currentMedications').value = (p.medicalInfo?.currentMedications || []).join(', ');
    document.getElementById('insuranceProvider').value = p.insurance?.provider || '';
    document.getElementById('policyNumber').value = p.insurance?.policyNumber || '';
    openModal('patientModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function savePatient() {
  const body = {
    firstName: document.getElementById('firstName').value.trim(),
    lastName: document.getElementById('lastName').value.trim(),
    dateOfBirth: document.getElementById('dateOfBirth').value,
    gender: document.getElementById('gender').value,
    bloodGroup: document.getElementById('bloodGroup').value,
    phone: document.getElementById('phone').value.trim(),
    email: document.getElementById('email').value.trim(),
    address: {
      street: document.getElementById('street').value,
      city: document.getElementById('city').value,
      state: document.getElementById('state').value,
      zipCode: document.getElementById('zipCode').value
    },
    emergencyContact: {
      name: document.getElementById('ecName').value,
      relationship: document.getElementById('ecRelationship').value,
      phone: document.getElementById('ecPhone').value
    },
    medicalInfo: {
      allergies: document.getElementById('allergies').value,
      chronicConditions: document.getElementById('chronicConditions').value,
      currentMedications: document.getElementById('currentMedications').value
    },
    insurance: {
      provider: document.getElementById('insuranceProvider').value,
      policyNumber: document.getElementById('policyNumber').value
    }
  };
  
  if (!body.firstName || !body.lastName || !body.dateOfBirth || !body.gender || !body.phone) {
    showNotification('Please fill in all mandatory fields (*)', 'warning');
    return;
  }
  
  try {
    if (editingId) {
      await apiRequest(`/patients/${editingId}`, { method: 'PUT', body });
      showNotification('Patient updated successfully', 'success');
    } else {
      await apiRequest('/patients', { method: 'POST', body });
      showNotification('Patient registered successfully', 'success');
    }
    closeModal('patientModal');
    loadPatients();
  } catch (err) { showNotification(err.message, 'error'); }
}

async function viewPatient(id) {
  try {
    const p = await apiRequest(`/patients/${id}`);
    const allergies = p.medicalInfo?.allergies || [];
    const conditions = p.medicalInfo?.chronicConditions || [];
    const meds = p.medicalInfo?.currentMedications || [];

    const allergyBadges = allergies.length 
      ? allergies.map(a => `<span class="badge" style="background:#fee2e2;color:#b91c1c;margin:0.15rem">${a}</span>`).join(' ')
      : '<span class="text-muted">None documented</span>';

    const conditionBadges = conditions.length 
      ? conditions.map(c => `<span class="badge" style="background:#fef3c7;color:#b45309;margin:0.15rem">${c}</span>`).join(' ')
      : '<span class="text-muted">None documented</span>';

    document.getElementById('viewPatientBody').innerHTML = `
      <div style="display:flex;align-items:center;gap:1.25rem;padding-bottom:1.25rem;border-bottom:1px solid var(--border-subtle);margin-bottom:1.25rem">
        <div style="font-size:2rem">${getAvatar(p.firstName + ' ' + p.lastName, 'style="width:56px;height:56px;font-size:1.4rem"')}</div>
        <div>
          <h2 style="font-size:1.35rem;font-weight:800;color:var(--text-main);line-height:1.2">${p.firstName} ${p.lastName}</h2>
          <div style="display:flex;gap:0.75rem;align-items:center;margin-top:0.35rem">
            <span style="font-family:monospace;font-weight:700;color:var(--primary);font-size:0.85rem">${p.patientId}</span>
            <span>•</span>
            <span class="text-muted">${calcAge(p.dateOfBirth)} years (${p.gender})</span>
            <span>•</span>
            ${badge(p.status)}
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-item"><div class="detail-label">Blood Group</div><div class="detail-value fw-700">${p.bloodGroup || 'Unknown'}</div></div>
        <div class="detail-item"><div class="detail-label">Date of Birth</div><div class="detail-value">${formatDate(p.dateOfBirth)}</div></div>
        <div class="detail-item"><div class="detail-label">Direct Phone</div><div class="detail-value"><i class="ri-phone-fill text-primary"></i> ${p.phone}</div></div>
        <div class="detail-item"><div class="detail-label">Email Address</div><div class="detail-value"><i class="ri-mail-fill text-primary"></i> ${p.email || 'None'}</div></div>
        
        <div class="detail-item detail-full">
          <div class="detail-label">Residential Address</div>
          <div class="detail-value">${[p.address?.street, p.address?.city, p.address?.state, p.address?.zipCode].filter(Boolean).join(', ') || 'No address provided'}</div>
        </div>

        <div class="detail-item">
          <div class="detail-label">Emergency Contact</div>
          <div class="detail-value">${p.emergencyContact?.name || 'None'}${p.emergencyContact?.relationship ? ` (${p.emergencyContact.relationship})` : ''}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Emergency Phone</div>
          <div class="detail-value">${p.emergencyContact?.phone || '-'}</div>
        </div>

        <div class="detail-item detail-full">
          <div class="detail-label">Documented Allergies</div>
          <div class="detail-value" style="margin-top:0.4rem">${allergyBadges}</div>
        </div>

        <div class="detail-item detail-full">
          <div class="detail-label">Chronic Medical Conditions</div>
          <div class="detail-value" style="margin-top:0.4rem">${conditionBadges}</div>
        </div>

        <div class="detail-item detail-full">
          <div class="detail-label">Insurance Details</div>
          <div class="detail-value">${p.insurance?.provider ? `${p.insurance.provider} (Policy #${p.insurance.policyNumber || 'N/A'})` : 'No insurance policy recorded'}</div>
        </div>
      </div>`;
    openModal('viewPatientModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function deletePatient(id, name) {
  if (!confirm(`Are you sure you want to deactivate patient "${name}"?`)) return;
  try {
    await apiRequest(`/patients/${id}`, { method: 'DELETE' });
    showNotification('Patient deactivated successfully', 'success');
    loadPatients();
  } catch (err) { showNotification(err.message, 'error'); }
}
