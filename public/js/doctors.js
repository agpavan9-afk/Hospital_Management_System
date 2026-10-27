let currentPage = 1, editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  initSidebar();
  loadDoctors();
  document.getElementById('btnAddDoctor').addEventListener('click', openAddModal);
  document.getElementById('saveDoctorBtn').addEventListener('click', saveDoctor);
  document.getElementById('searchInput').addEventListener('input', debounce(() => { currentPage = 1; loadDoctors(); }));
  document.getElementById('deptFilter').addEventListener('change', () => { currentPage = 1; loadDoctors(); });
  document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; loadDoctors(); });
  document.getElementById('addAvailBtn').addEventListener('click', addAvailRow);
  document.getElementById('createAccount').addEventListener('change', (e) => {
    document.getElementById('accountFields').classList.toggle('hidden', !e.target.checked);
  });
});

async function loadDoctors(page = currentPage) {
  currentPage = page;
  const params = new URLSearchParams({ page, limit: 10 });
  const s = document.getElementById('searchInput').value;
  const d = document.getElementById('deptFilter').value;
  const st = document.getElementById('statusFilter').value;
  if (s) params.set('search', s);
  if (d) params.set('department', d);
  if (st) params.set('status', st);
  try {
    const res = await apiRequest(`/doctors?${params}`);
    renderTable(res.data);
    renderPagination('pagination', res.pagination, loadDoctors);
  } catch (err) { showNotification(err.message, 'error'); }
}

function renderTable(doctors) {
  const tb = document.getElementById('doctorsTable');
  if (!doctors.length) {
    tb.innerHTML = `
      <tr>
        <td colspan="8" class="empty-state">
          <div class="empty-icon"><i class="ri-stethoscope-line"></i></div>
          <p>No medical staff records found</p>
        </td>
      </tr>`;
    return;
  }
  tb.innerHTML = doctors.map(d => {
    const docName = `Dr. ${d.firstName} ${d.lastName}`;
    return `
      <tr>
        <td class="cell-main">
          <span style="font-family:monospace;font-weight:700;color:var(--primary)">${d.employeeId}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center">
            ${getAvatar(docName)}
            <div>
              <div class="cell-main">${docName}</div>
              <div class="cell-sub">${d.email}</div>
            </div>
          </div>
        </td>
        <td><span class="fw-700">${d.specialization}</span></td>
        <td><span class="badge" style="background:#eff6ff;color:var(--primary);border:1px solid #bfdbfe">${d.department}</span></td>
        <td><span class="fw-700 text-success">${formatCurrency(d.consultationFee)}</span></td>
        <td><span class="text-muted fw-600">${d.experience || 0} yrs</span></td>
        <td>${badge(d.status)}</td>
        <td>
          <div class="btn-group">
            <button class="btn btn-secondary btn-sm btn-icon" onclick="viewDoctor('${d._id}')" title="View Profile">
              <i class="ri-eye-line text-primary"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="editDoctor('${d._id}')" title="Edit Doctor">
              <i class="ri-edit-line text-warning"></i>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" onclick="deleteDoctor('${d._id}','${docName}')" title="Deactivate Doctor">
              <i class="ri-delete-bin-line text-danger"></i>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function openAddModal() {
  editingId = null;
  document.getElementById('doctorModalTitle').innerHTML = '<i class="ri-user-add-line text-primary"></i> Add Doctor / Staff';
  document.getElementById('doctorForm').reset();
  document.getElementById('doctorId').value = '';
  document.getElementById('availabilityContainer').innerHTML = '';
  document.getElementById('accountFields').classList.add('hidden');
  addAvailRow();
  openModal('doctorModal');
}

function addAvailRow() {
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const div = document.createElement('div');
  div.className = 'availability-row';
  div.innerHTML = `
    <div class="form-group" style="margin-bottom:0">
      <label style="font-size:0.75rem">Day of Week</label>
      <select class="form-control avail-day"><option value="">Select Day</option>${days.map(d=>`<option>${d}</option>`).join('')}</select>
    </div>
    <div class="form-group" style="margin-bottom:0">
      <label style="font-size:0.75rem">Shift Start</label>
      <input type="time" class="form-control avail-start">
    </div>
    <div class="form-group" style="margin-bottom:0">
      <label style="font-size:0.75rem">Shift End</label>
      <input type="time" class="form-control avail-end">
    </div>
    <button type="button" class="avail-remove" onclick="this.parentElement.remove()" title="Remove shift"><i class="ri-close-circle-fill"></i></button>`;
  document.getElementById('availabilityContainer').appendChild(div);
}

async function editDoctor(id) {
  try {
    const d = await apiRequest(`/doctors/${id}`);
    editingId = id;
    document.getElementById('doctorModalTitle').innerHTML = `<i class="ri-edit-line text-warning"></i> Edit Doctor (Dr. ${d.firstName} ${d.lastName})`;
    document.getElementById('doctorId').value = id;
    document.getElementById('firstName').value = d.firstName || '';
    document.getElementById('lastName').value = d.lastName || '';
    document.getElementById('email').value = d.email || '';
    document.getElementById('phone').value = d.phone || '';
    document.getElementById('gender').value = d.gender || '';
    document.getElementById('dateOfBirth').value = d.dateOfBirth ? d.dateOfBirth.split('T')[0] : '';
    document.getElementById('specialization').value = d.specialization || '';
    document.getElementById('department').value = d.department || '';
    document.getElementById('qualifications').value = (d.qualifications || []).join(', ');
    document.getElementById('experience').value = d.experience || '';
    document.getElementById('consultationFee').value = d.consultationFee || '';
    
    const ac = document.getElementById('availabilityContainer');
    ac.innerHTML = '';
    (d.availability || []).forEach(av => {
      addAvailRow();
      const rows = ac.querySelectorAll('.availability-row');
      const row = rows[rows.length - 1];
      row.querySelector('.avail-day').value = av.day;
      row.querySelector('.avail-start').value = av.startTime;
      row.querySelector('.avail-end').value = av.endTime;
    });
    if (!d.availability?.length) addAvailRow();
    document.getElementById('accountFields').classList.add('hidden');
    document.getElementById('createAccount').checked = false;
    openModal('doctorModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function saveDoctor() {
  const availability = Array.from(document.querySelectorAll('.availability-row')).map(r => ({
    day: r.querySelector('.avail-day').value,
    startTime: r.querySelector('.avail-start').value,
    endTime: r.querySelector('.avail-end').value
  })).filter(a => a.day && a.startTime && a.endTime);

  const body = {
    firstName: document.getElementById('firstName').value.trim(),
    lastName: document.getElementById('lastName').value.trim(),
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    gender: document.getElementById('gender').value,
    dateOfBirth: document.getElementById('dateOfBirth').value || undefined,
    specialization: document.getElementById('specialization').value.trim(),
    department: document.getElementById('department').value,
    qualifications: document.getElementById('qualifications').value,
    experience: document.getElementById('experience').value || undefined,
    consultationFee: document.getElementById('consultationFee').value,
    availability,
    createAccount: document.getElementById('createAccount').checked,
    username: document.getElementById('username').value.trim(),
    password: document.getElementById('password').value
  };

  if (!body.firstName || !body.lastName || !body.email || !body.phone || !body.specialization || !body.department || !body.consultationFee) {
    showNotification('Please fill in all mandatory fields (*)', 'warning');
    return;
  }

  try {
    if (editingId) {
      await apiRequest(`/doctors/${editingId}`, { method: 'PUT', body });
      showNotification('Doctor profile updated', 'success');
    } else {
      await apiRequest('/doctors', { method: 'POST', body });
      showNotification('Doctor added successfully', 'success');
    }
    closeModal('doctorModal');
    loadDoctors();
  } catch (err) { showNotification(err.message, 'error'); }
}

async function viewDoctor(id) {
  try {
    const d = await apiRequest(`/doctors/${id}`);
    const availChips = (d.availability || []).length
      ? d.availability.map(a => `<span class="badge" style="background:#f1f5f9;color:var(--text-main);margin:0.2rem;border:1px solid #cbd5e1"><i class="ri-time-line"></i> ${a.day}: ${a.startTime} - ${a.endTime}</span>`).join(' ')
      : '<span class="text-muted">No scheduled hours configured</span>';

    document.getElementById('viewDoctorBody').innerHTML = `
      <div style="display:flex;align-items:center;gap:1.25rem;padding-bottom:1.25rem;border-bottom:1px solid var(--border-subtle);margin-bottom:1.25rem">
        <div style="font-size:2rem">${getAvatar('Dr. ' + d.firstName + ' ' + d.lastName, 'style="width:56px;height:56px;font-size:1.4rem"')}</div>
        <div>
          <h2 style="font-size:1.35rem;font-weight:800;color:var(--text-main);line-height:1.2">Dr. ${d.firstName} ${d.lastName}</h2>
          <div style="display:flex;gap:0.75rem;align-items:center;margin-top:0.35rem">
            <span style="font-family:monospace;font-weight:700;color:var(--primary);font-size:0.85rem">${d.employeeId}</span>
            <span>•</span>
            <span class="text-muted">${d.specialization} (${d.department})</span>
            <span>•</span>
            ${badge(d.status)}
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-item"><div class="detail-label">Department</div><div class="detail-value fw-700">${d.department}</div></div>
        <div class="detail-item"><div class="detail-label">Specialization</div><div class="detail-value">${d.specialization}</div></div>
        <div class="detail-item"><div class="detail-label">Work Email</div><div class="detail-value"><i class="ri-mail-line text-primary"></i> ${d.email}</div></div>
        <div class="detail-item"><div class="detail-label">Work Phone</div><div class="detail-value"><i class="ri-phone-line text-primary"></i> ${d.phone}</div></div>
        <div class="detail-item"><div class="detail-label">Clinical Experience</div><div class="detail-value">${d.experience || 0} years</div></div>
        <div class="detail-item"><div class="detail-label">Consultation Fee</div><div class="detail-value text-success fw-700">${formatCurrency(d.consultationFee)}</div></div>
        <div class="detail-item detail-full"><div class="detail-label">Qualifications</div><div class="detail-value">${(d.qualifications || []).join(', ') || 'None listed'}</div></div>
        <div class="detail-item detail-full">
          <div class="detail-label">Weekly Schedule & Availability</div>
          <div class="detail-value" style="margin-top:0.4rem">${availChips}</div>
        </div>
      </div>`;
    openModal('viewDoctorModal');
  } catch (err) { showNotification(err.message, 'error'); }
}

async function deleteDoctor(id, name) {
  if (!confirm(`Are you sure you want to deactivate ${name}?`)) return;
  try {
    await apiRequest(`/doctors/${id}`, { method: 'DELETE' });
    showNotification('Doctor status changed to inactive', 'success');
    loadDoctors();
  } catch (err) { showNotification(err.message, 'error'); }
}
