document.addEventListener('DOMContentLoaded', async () => {
  if (!checkAuth()) return;
  initSidebar();
  const user = getUser();
  if (user) {
    const title = user.role === 'doctor' ? `Dr. ${user.firstName} ${user.lastName}` : `${user.firstName} ${user.lastName} (${user.role.toUpperCase()})`;
    document.getElementById('welcomeMsg').textContent = `Welcome back, ${title} • Operational Overview`;
  }
  
  try {
    const d = await apiRequest('/dashboard/stats');
    document.getElementById('statPatients').textContent = (d.totalPatients || 0).toLocaleString();
    document.getElementById('statDoctors').textContent = (d.totalDoctors || 0).toLocaleString();
    document.getElementById('statAppts').textContent = (d.todayAppointments || 0).toLocaleString();
    document.getElementById('statAdmitted').textContent = (d.admittedPatients || 0).toLocaleString();
    document.getElementById('statBills').textContent = (d.pendingBills || 0).toLocaleString();
    document.getElementById('statMeds').textContent = (d.lowStockMedicines || 0).toLocaleString();

    // Today's appointments
    const apptTb = document.getElementById('todayApptTable');
    if (!d.todayAppointmentsList?.length) {
      apptTb.innerHTML = `
        <tr>
          <td colspan="4" class="empty-state">
            <div class="empty-icon"><i class="ri-calendar-check-line"></i></div>
            <p>No appointments booked for today</p>
          </td>
        </tr>`;
    } else {
      apptTb.innerHTML = d.todayAppointmentsList.map(a => {
        const pName = `${a.patient?.firstName || ''} ${a.patient?.lastName || ''}`.trim() || 'Anonymous Patient';
        const dName = `Dr. ${a.doctor?.firstName || ''} ${a.doctor?.lastName || ''}`.trim();
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center">
                ${getAvatar(pName)}
                <div>
                  <div class="cell-main">${pName}</div>
                  <div class="cell-sub">${a.patient?.patientId || '-'}</div>
                </div>
              </div>
            </td>
            <td>
              <div class="cell-main">${dName}</div>
              <div class="cell-sub">${a.doctor?.specialization || 'Consultant'}</div>
            </td>
            <td>
              <span style="font-weight:700;color:var(--text-main)"><i class="ri-time-line text-muted"></i> ${a.startTime} - ${a.endTime}</span>
            </td>
            <td>${badge(a.status)}</td>
          </tr>`;
      }).join('');
    }

    // Activities
    const actEl = document.getElementById('activityList');
    const iconMap = {
      user_login: 'ri-login-box-line',
      patient_registered: 'ri-user-add-line',
      appointment_booked: 'ri-calendar-event-line',
      appointment_completed: 'ri-checkbox-circle-line',
      appointment_cancelled: 'ri-close-circle-line',
      prescription_created: 'ri-file-text-line',
      bill_generated: 'ri-receipt-line',
      bill_paid: 'ri-money-dollar-circle-line',
      medicine_added: 'ri-medicine-bottle-line',
      medicine_low_stock: 'ri-alert-line',
      doctor_added: 'ri-stethoscope-line'
    };
    const typeClass = {
      user_login: 'login',
      patient_registered: 'patient',
      appointment_booked: 'appointment',
      appointment_completed: 'appointment',
      appointment_cancelled: 'appointment',
      prescription_created: 'prescription',
      bill_generated: 'bill',
      bill_paid: 'bill',
      medicine_added: 'medicine',
      medicine_low_stock: 'medicine',
      doctor_added: 'doctor'
    };

    if (!d.recentActivities?.length) {
      actEl.innerHTML = `
        <li class="empty-state" style="padding:1.5rem">
          <p>No recent activity recorded</p>
        </li>`;
    } else {
      actEl.innerHTML = d.recentActivities.map(a => {
        const icon = iconMap[a.type] || 'ri-checkbox-blank-circle-line';
        return `
          <li class="activity-item">
            <div class="activity-icon ${typeClass[a.type] || ''}">
              <i class="${icon}"></i>
            </div>
            <div class="activity-content">
              <div class="activity-text">${a.message}</div>
              <div class="activity-time"><i class="ri-time-line"></i> ${formatDateTime(a.createdAt)}</div>
            </div>
          </li>`;
      }).join('');
    }

    // Low stock
    const lowTb = document.getElementById('lowStockTable');
    if (!lowTb) return;
    if (!d.lowStockList?.length) {
      lowTb.innerHTML = `
        <tr>
          <td colspan="3" class="empty-state" style="padding:1.5rem">
            <div class="empty-icon"><i class="ri-checkbox-circle-line text-success"></i></div>
            <p>All medicines are sufficiently stocked</p>
          </td>
        </tr>`;
    } else {
      lowTb.innerHTML = d.lowStockList.map(m => `
        <tr class="low-stock-row">
          <td>
            <div class="cell-main">${m.name}</div>
            <div class="cell-sub">${m.medicineId}</div>
          </td>
          <td>
            <span class="badge badge-pending"><i class="ri-error-warning-fill"></i> ${m.stockQuantity} left</span>
          </td>
          <td>
            <span class="text-muted fw-600">${m.reorderLevel} min</span>
          </td>
        </tr>`).join('');
    }

    // Load pending approvals for admin
    const user = getUser();
    if (user && user.role === 'admin') {
      loadPendingApprovals();
    }
  } catch (err) {
    showNotification('Failed to load dashboard: ' + err.message, 'error');
  }
});

async function loadPendingApprovals() {
  try {
    const card = document.getElementById('pendingApprovalsCard');
    const table = document.getElementById('pendingApprovalsTable');
    const empty = document.getElementById('pendingApprovalsEmpty');
    if (!card) return;
    card.style.display = 'block';
    if (!table) return;
    table.innerHTML = `<tr><td colspan="4" class="loading"><i class="ri-loader-4-line ri-spin"></i> Loading...</td></tr>`;
    if (empty) empty.style.display = 'none';
    const users = await apiRequest('/auth/pending');
    if (!users || users.length === 0) {
      table.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    table.innerHTML = users.map(u => `
      <tr>
        <td>
          <div style="font-weight:600">${u.firstName} ${u.lastName}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">${u.role}</div>
        </td>
        <td>${u.username}</td>
        <td>${u.email}</td>
        <td style="text-align:right; display:flex; gap:0.5rem; justify-content:flex-end">
          <button class="btn btn-sm btn-success" onclick="approveUser('${u._id}')"><i class="ri-check-line"></i> Approve</button>
          <button class="btn btn-sm btn-danger" onclick="rejectUser('${u._id}')"><i class="ri-close-line"></i> Reject</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    showNotification(err.message || 'Failed to load pending approvals', 'error');
  }
}

async function approveUser(id) {
  try {
    await apiRequest(`/auth/approve/${id}`, { method: 'POST' });
    showNotification('User approved successfully', 'success');
    loadPendingApprovals();
  } catch (err) {
    showNotification(err.message || 'Failed to approve user', 'error');
  }
}

async function rejectUser(id) {
  if (!confirm('Are you sure you want to reject this registration?')) return;
  try {
    await apiRequest(`/auth/reject/${id}`, { method: 'POST' });
    showNotification('User rejected', 'warning');
    loadPendingApprovals();
  } catch (err) {
    showNotification(err.message || 'Failed to reject user', 'error');
  }
}
