let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadRecords();
  loadPatientDropdown();
  document.getElementById('btnNewRecord').addEventListener('click', openAddModal);
  document.getElementById('saveRecordBtn').addEventListener('click', saveRecord);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadRecords(); }));
  document.getElementById('recPatient').addEventListener('change', loadPatientAppointments);
});

async function loadPatientDropdown() {
  try {
    const res = await apiRequest('/patients?limit=200&status=active');
    const sel = document.getElementById('recPatient');
    sel.innerHTML = '<option value="">Select Patient</option>';
    res.data.forEach(p => sel.innerHTML += `<option value="${p._id}">${p.firstName} ${p.lastName} (${p.patientId})</option>`);
  } catch (e) {}
}

async function loadPatientAppointments() {
  const pid = document.getElementById('recPatient').value;
  const sel = document.getElementById('recAppt');
  sel.innerHTML = '<option value="">None / Walk-in Consultation</option>';
  if (!pid) return;
  try {
    const res = await apiRequest(`/appointments?patient=${pid}&limit=20`);
    res.data.forEach(a => sel.innerHTML += `<option value="${a._id}">${a.appointmentId} — ${formatDate(a.date)} (${a.startTime})</option>`);
  } catch (e) {}
}

async function loadRecords(page = currentPage) {
  currentPage = page;
  const params = new URLSearchParams({ page, limit: 10 });
  const search = document.getElementById('searchInput')?.value;
  if (search) params.set('search', search);
  try {
    const res = await apiRequest(`/medical-records?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadRecords);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(records) {
  const tb = document.getElementById('recordsTable');
  if (!records.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          <div class="empty-icon"><i class="ri-file-list-3-line"></i></div>
          <p>No clinical records found</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = records.map(r => {
    const pName = `${r.patient?.firstName || ''} ${r.patient?.lastName || ''}`.trim() || 'Patient';
    const dName = `Dr. ${r.doctor?.firstName || ''} ${r.doctor?.lastName || ''}`.trim();
    return `
      <tr>
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${r.recordId}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center">
            ${getAvatar(pName)}
            <div>
              <div class="cell-main">${pName}</div>
              <div class="cell-sub">${r.patient?.patientId || '-'}</div>
            </div>
          </div>
        </td>
        <td>
          <div class="cell-main">${dName}</div>
          <div class="cell-sub">${r.doctor?.specialization || 'Attending Physician'}</div>
        </td>
        <td>
          <span class="fw-700">${formatDate(r.date)}</span>
        </td>
        <td>
          <span class="fw-600" style="color:var(--text-main)">${r.diagnosis?.substring(0, 55)}${r.diagnosis?.length > 55 ? '...' : ''}</span>
        </td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="viewRecord('${r._id}')" title="View Full Consultation Record">
              <i class="ri-eye-line text-primary"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editRecord('${r._id}')" title="Edit Clinical Notes">
              <i class="ri-edit-line text-warning"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openAddModal() {
  editingId = null;
  document.getElementById('recordModalTitle').innerHTML = '<i class="ri-file-add-line text-primary"></i> Record Clinical Consultation';
  document.getElementById('recordForm').reset();
  document.getElementById('recordId').value = '';
  openModal('recordModal');
}

async function editRecord(id) {
  try {
    const r = await apiRequest(`/medical-records/${id}`);
    editingId = id;
    document.getElementById('recordModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Edit Medical Record (${r.recordId})`;
    document.getElementById('recordId').value = id;
    document.getElementById('recPatient').value = r.patient?._id || '';
    document.getElementById('recAppt').value = r.appointment?._id || '';
    document.getElementById('recSymptoms').value = (r.symptoms || []).join(', ');
    document.getElementById('recDiagnosis').value = r.diagnosis || '';
    document.getElementById('recTreatment').value = r.treatmentPlan || '';
    document.getElementById('recNotes').value = r.notes || '';
    if (r.vitals) {
      document.getElementById('vBP').value = r.vitals.bloodPressure || '';
      document.getElementById('vHR').value = r.vitals.heartRate || '';
      document.getElementById('vTemp').value = r.vitals.temperature || '';
      document.getElementById('vO2').value = r.vitals.oxygenSaturation || '';
      document.getElementById('vWeight').value = r.vitals.weight || '';
      document.getElementById('vHeight').value = r.vitals.height || '';
    }
    openModal('recordModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function saveRecord() {
  const body = {
    patient: document.getElementById('recPatient').value,
    appointment: document.getElementById('recAppt').value || undefined,
    symptoms: document.getElementById('recSymptoms').value,
    diagnosis: document.getElementById('recDiagnosis').value.trim(),
    treatmentPlan: document.getElementById('recTreatment').value,
    notes: document.getElementById('recNotes').value,
    vitals: {
      bloodPressure: document.getElementById('vBP').value,
      heartRate: document.getElementById('vHR').value || undefined,
      temperature: document.getElementById('vTemp').value || undefined,
      oxygenSaturation: document.getElementById('vO2').value || undefined,
      weight: document.getElementById('vWeight').value || undefined,
      height: document.getElementById('vHeight').value || undefined
    }
  };
  if (!body.patient || !body.diagnosis) {
    showNotification('Patient selection and Diagnosis are required', 'warning');
    return;
  }
  try {
    if (editingId) {
      await apiRequest(`/medical-records/${editingId}`, { method: 'PUT', body });
      showNotification('Medical record updated successfully', 'success');
    } else {
      await apiRequest('/medical-records', { method: 'POST', body });
      showNotification('Clinical record documented successfully', 'success');
    }
    closeModal('recordModal');
    loadRecords();
  } catch (err) { showNotification(err.message, 'error'); }
}

async function viewRecord(id) {
  try {
    const r = await apiRequest(`/medical-records/${id}`);
    const pName = `${r.patient?.firstName} ${r.patient?.lastName}`;
    const dName = `Dr. ${r.doctor?.firstName} ${r.doctor?.lastName}`;
    
    document.getElementById('viewRecordBody').innerHTML = `
      <div style="border-bottom:2px solid var(--primary);padding-bottom:1rem;margin-bottom:1.25rem">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <h2 style="font-size:1.35rem;font-weight:800;color:var(--text-main)">CarePoint Health System</h2>
            <p class="text-muted text-sm">Official Clinical Consultation Summary</p>
          </div>
          <div class="text-right">
            <span style="font-family:monospace;font-size:1.1rem;font-weight:800;color:var(--primary)">${r.recordId}</span>
            <div class="text-muted text-sm">${formatDate(r.date)}</div>
          </div>
        </div>
      </div>

      <div class="detail-grid mb-2">
        <div class="detail-item">
          <div class="detail-label">Patient Name</div>
          <div class="detail-value fw-700">${pName} (${r.patient?.patientId || '-'})</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Attending Physician</div>
          <div class="detail-value fw-700">${dName} — ${r.doctor?.specialization || ''}</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Patient Age / Gender</div>
          <div class="detail-value">${calcAge(r.patient?.dateOfBirth)} yrs (${r.patient?.gender || 'N/A'})</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Blood Group</div>
          <div class="detail-value">${r.patient?.bloodGroup || 'Unknown'}</div>
        </div>
      </div>

      <div class="form-section mb-2" style="background:#fff;border-left:4px solid var(--primary)">
        <div class="detail-label text-primary">Primary Clinical Diagnosis</div>
        <div style="font-size:1.05rem;font-weight:700;color:var(--text-main);margin-top:0.35rem">${r.diagnosis}</div>
      </div>

      <div class="detail-grid mb-2">
        <div class="detail-item detail-full">
          <div class="detail-label">Presenting Symptoms</div>
          <div class="detail-value">${(r.symptoms || []).join(', ') || 'None documented'}</div>
        </div>
        <div class="detail-item detail-full">
          <div class="detail-label">Prescribed Treatment Plan</div>
          <div class="detail-value">${r.treatmentPlan || 'No specific regimen noted'}</div>
        </div>
        <div class="detail-item detail-full">
          <div class="detail-label">Clinical Observations & Notes</div>
          <div class="detail-value">${r.notes || 'None'}</div>
        </div>
      </div>

      ${r.vitals ? `
      <div class="form-section">
        <div class="form-section-title"><i class="ri-heart-pulse-line text-rose"></i> Recorded Vital Signs</div>
        <div class="detail-grid">
          <div class="detail-item"><div class="detail-label">Blood Pressure</div><div class="detail-value fw-700">${r.vitals.bloodPressure || '-'} mmHg</div></div>
          <div class="detail-item"><div class="detail-label">Heart Rate</div><div class="detail-value fw-700">${r.vitals.heartRate ? r.vitals.heartRate + ' bpm' : '-'}</div></div>
          <div class="detail-item"><div class="detail-label">Body Temperature</div><div class="detail-value fw-700">${r.vitals.temperature ? r.vitals.temperature + ' °F' : '-'}</div></div>
          <div class="detail-item"><div class="detail-label">Oxygen Saturation (SpO₂)</div><div class="detail-value fw-700">${r.vitals.oxygenSaturation ? r.vitals.oxygenSaturation + ' %' : '-'}</div></div>
          <div class="detail-item"><div class="detail-label">Body Weight</div><div class="detail-value">${r.vitals.weight ? r.vitals.weight + ' kg' : '-'}</div></div>
          <div class="detail-item"><div class="detail-label">Height</div><div class="detail-value">${r.vitals.height ? r.vitals.height + ' cm' : '-'}</div></div>
        </div>
      </div>` : ''}
    `;
    openModal('viewRecordModal');
  } catch (err) { showNotification(err.message, 'error'); }
}
