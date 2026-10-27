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
  } catch (err) {
    showNotification('Failed to load dashboard: ' + err.message, 'error');
  }
});
