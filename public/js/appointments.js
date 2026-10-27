let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadAppointments();
  loadDropdowns();

  document.getElementById('btnBook').addEventListener('click', openBookModal);
  document.getElementById('saveApptBtn').addEventListener('click', saveAppointment);
  document.getElementById('saveStatusBtn').addEventListener('click', saveStatus);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadAppointments(); }));
  document.getElementById('dateFilter').addEventListener('change', () => { currentPage = 1; loadAppointments(); });
  document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; loadAppointments(); });
  document.getElementById('apptDoctor').addEventListener('change', loadSlots);
  document.getElementById('apptDate').addEventListener('change', loadSlots);
  document.getElementById('newStatus').addEventListener('change', (e) => {
    document.getElementById('cancelReasonGroup').style.display = e.target.value === 'Cancelled' ? 'block' : 'none';
  });
});

async function loadDropdowns() {
  try {
    const [patients, doctors] = await Promise.all([
      apiRequest('/patients?limit=200&status=active'),
      apiRequest('/doctors?limit=100&status=active')
    ]);
    const pSel = document.getElementById('apptPatient');
    pSel.innerHTML = '<option value="">Select Registered Patient</option>';
    patients.data.forEach(p => pSel.innerHTML += `<option value="${p._id}">${p.firstName} ${p.lastName} (${p.patientId})</option>`);
    
    const dSel = document.getElementById('apptDoctor');
    dSel.innerHTML = '<option value="">Select Consulting Doctor</option>';
    doctors.data.forEach(d => dSel.innerHTML += `<option value="${d._id}">Dr. ${d.firstName} ${d.lastName} — ${d.specialization} (${d.department})</option>`);
  } catch (err) { showNotification('Error loading dropdowns: ' + err.message, 'error'); }
}

async function loadSlots() {
  const doctorId = document.getElementById('apptDoctor').value;
  const date = document.getElementById('apptDate').value;
  const grid = document.getElementById('slotGrid');
  if (!doctorId || !date) {
    grid.innerHTML = '<p class="text-muted text-sm"><i class="ri-information-line"></i> Select doctor and appointment date to load available slots</p>';
    return;
  }
  grid.innerHTML = '<p class="text-muted text-sm"><i class="ri-loader-4-line ri-spin"></i> Checking doctor shift & appointments...</p>';
  try {
    const slots = await apiRequest(`/appointments/available-slots?doctorId=${doctorId}&date=${date}`);
    if (!slots.length) {
      grid.innerHTML = '<p class="text-warning text-sm fw-600"><i class="ri-calendar-close-line"></i> No open slots on this date (Doctor off or fully booked)</p>';
      return;
    }
    grid.innerHTML = slots.map(s => `
      <button type="button" class="slot-btn" data-start="${s.startTime}" data-end="${s.endTime}">
        <i class="ri-time-line"></i> ${s.startTime} - ${s.endTime}
      </button>`).join('');
      
    grid.querySelectorAll('.slot-btn').forEach(btn => btn.addEventListener('click', () => {
      grid.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      document.getElementById('apptStart').value = btn.dataset.start;
      document.getElementById('apptEnd').value = btn.dataset.end;
    }));
  } catch (err) {
    grid.innerHTML = '<p class="text-danger text-sm">Error checking slot availability</p>';
  }
}

async function loadAppointments(page = currentPage) {
  currentPage = page;
  const params = new URLSearchParams({ page, limit: 10 });
  const date = document.getElementById('dateFilter').value;
  const status = document.getElementById('statusFilter').value;
  const search = document.getElementById('searchInput')?.value;
  if (date) params.set('date', date);
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  try {
    const res = await apiRequest(`/appointments?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadAppointments);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(apts) {
  const tb = document.getElementById('apptsTable');
  if (!apts.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="8" class="empty-state">
          <div class="empty-icon"><i class="ri-calendar-event-line"></i></div>
          <p>No appointment records match the selected criteria</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = apts.map(a => {
    const pName = `${a.patient?.firstName || ''} ${a.patient?.lastName || ''}`.trim() || 'Patient';
    const dName = `Dr. ${a.doctor?.firstName || ''} ${a.doctor?.lastName || ''}`.trim();
    return `
      <tr>
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${a.appointmentId}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center">
            ${getAvatar(pName)}
            <div>
              <div class="cell-main">${pName}</div>
              <div class="cell-sub">${a.patient?.phone || a.patient?.patientId || '-'}</div>
            </div>
          </div>
        </td>
        <td>
          <div class="cell-main">${dName}</div>
          <div class="cell-sub">${a.doctor?.specialization || a.department || 'Consultant'}</div>
        </td>
        <td>
          <span class="fw-700">${formatDate(a.date)}</span>
        </td>
        <td>
          <span class="badge" style="background:#f1f5f9;color:var(--text-main);border:1px solid #cbd5e1">
            <i class="ri-time-line"></i> ${a.startTime} - ${a.endTime}
          </span>
        </td>
        <td>
          <span class="fw-600">${a.type}</span>
        </td>
        <td>${badge(a.status)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editAppointment('${a._id}')" title="Edit Appointment Details">
              <i class="ri-edit-line text-warning"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="openStatusModal('${a._id}','${a.status}')" title="Change Status">
              <i class="ri-refresh-line text-primary"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openBookModal() {
  editingId = null;
  document.getElementById('apptModalTitle').innerHTML = '<i class="ri-calendar-check-line text-primary"></i> Book Patient Appointment';
  document.getElementById('apptForm').reset();
  document.getElementById('apptId').value = '';
  document.getElementById('slotGrid').innerHTML = '<p class="text-muted text-sm"><i class="ri-information-line"></i> Select doctor and appointment date to load available slots</p>';
  openModal('apptModal');
}

async function editAppointment(id) {
  try {
    const a = await apiRequest(`/appointments/${id}`);
    editingId = id;
    document.getElementById('apptModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Reschedule / Edit Appointment (${a.appointmentId})`;
    document.getElementById('apptId').value = id;
    document.getElementById('apptPatient').value = a.patient?._id || '';
    document.getElementById('apptDoctor').value = a.doctor?._id || '';
    document.getElementById('apptDate').value = a.date ? a.date.split('T')[0] : '';
    document.getElementById('apptStart').value = a.startTime || '';
    document.getElementById('apptEnd').value = a.endTime || '';
    document.getElementById('apptType').value = a.type || 'Consultation';
    document.getElementById('apptStatus').value = a.status || 'Scheduled';
    document.getElementById('apptReason').value = a.reason || '';
    document.getElementById('apptNotes').value = a.notes || '';
    openModal('apptModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function saveAppointment() {
  const body = {
    patient: document.getElementById('apptPatient').value,
    doctor: document.getElementById('apptDoctor').value,
    date: document.getElementById('apptDate').value,
    startTime: document.getElementById('apptStart').value,
    endTime: document.getElementById('apptEnd').value,
    type: document.getElementById('apptType').value,
    status: document.getElementById('apptStatus').value,
    reason: document.getElementById('apptReason').value,
    notes: document.getElementById('apptNotes').value
  };

  if (!body.patient || !body.doctor || !body.date || !body.startTime || !body.endTime) {
    showNotification('Please choose a patient, doctor, date, and click an available time slot', 'warning');
    return;
  }

  try {
    if (editingId) {
      await apiRequest(`/appointments/${editingId}`, { method: 'PUT', body });
      showNotification('Appointment updated successfully', 'success');
    } else {
      await apiRequest('/appointments', { method: 'POST', body });
      showNotification('Appointment successfully confirmed & booked', 'success');
    }
    closeModal('apptModal');
    loadAppointments();
  } catch (err) {
    showNotification(err.message, 'error');
  }
}

function openStatusModal(id, currentStatus) {
  document.getElementById('statusApptId').value = id;
  document.getElementById('newStatus').value = currentStatus;
  document.getElementById('cancelReason').value = '';
  document.getElementById('cancelReasonGroup').style.display = currentStatus === 'Cancelled' ? 'block' : 'none';
  openModal('statusModal');
}

async function saveStatus() {
  const id = document.getElementById('statusApptId').value;
  const status = document.getElementById('newStatus').value;
  const cancelReason = document.getElementById('cancelReason').value;
  if (status === 'Cancelled' && !cancelReason.trim()) {
    showNotification('Please provide a short reason for cancellation', 'warning');
    return;
  }
  try {
    await apiRequest(`/appointments/${id}/status`, { method: 'PATCH', body: { status, cancelReason } });
    showNotification('Appointment status updated', 'success');
    closeModal('statusModal');
    loadAppointments();
  } catch (err) { showNotification(err.message, 'error'); }
}
