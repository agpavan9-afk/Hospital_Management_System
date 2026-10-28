let currentPatientData = null;
let doctorsList = [];

document.addEventListener('DOMContentLoaded', async () => {
  initSidebar();
  const user = getUser();
  if (!user) return;

  // Set minimum date to today for booking
  const todayStr = new Date().toISOString().split('T')[0];
  const dateInput = document.getElementById('bookDate');
  if (dateInput) dateInput.min = todayStr;

  await loadPortalData();
  await loadDoctorsForBooking();

  const form = document.getElementById('bookApptForm');
  if (form) {
    form.addEventListener('submit', handleBookSubmit);
  }
});

function switchPortalTab(tabName, btn) {
  document.querySelectorAll('.portal-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.portal-section').forEach(s => s.classList.add('hidden'));

  btn.classList.add('active');
  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.classList.remove('hidden');
}

async function loadPortalData() {
  try {
    // 1. Fetch Patient Profile & History
    const profileRes = await apiRequest('/patients/me');
    const patient = profileRes.patient;
    currentPatientData = patient;

    renderPatientBanner(patient);

    // 2. Load Appointments
    const apptsRes = await apiRequest('/appointments');
    const appointments = apptsRes.data || [];
    renderAppointments(appointments);

    // 3. Load Medical Records
    const recordsRes = await apiRequest('/medical-records');
    const records = recordsRes.data || [];
    renderRecords(records);

    // 4. Load Prescriptions
    const rxRes = await apiRequest('/prescriptions');
    const prescriptions = rxRes.data || [];
    renderPrescriptions(prescriptions);

    // 5. Load Billing
    const billsRes = await apiRequest('/billing');
    const bills = billsRes.data || [];
    renderBilling(bills);

    // Update Stats
    document.getElementById('statAppointments').textContent = appointments.length;
    document.getElementById('statPrescriptions').textContent = prescriptions.length;
    document.getElementById('statRecords').textContent = records.length;

  } catch (error) {
    console.error('Portal load error:', error);
    showNotification(error.message || 'Error loading health portal data', 'error');
  }
}

function calculateAge(dob) {
  if (!dob) return 'N/A';
  const diff = Date.now() - new Date(dob).getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

function renderPatientBanner(p) {
  if (!p) return;
  const initials = ((p.firstName?.[0] || '') + (p.lastName?.[0] || '')).toUpperCase();
  document.getElementById('bannerAvatar').textContent = initials;
  document.getElementById('bannerName').textContent = `${p.firstName} ${p.lastName}`;

  const age = calculateAge(p.dateOfBirth);
  const chipsHtml = `
    <span class="patient-meta-chip"><i class="ri-id-card-line"></i> MRN: ${p.patientId}</span>
    <span class="patient-meta-chip"><i class="ri-calendar-line"></i> Age: ${age} yrs (${p.gender})</span>
    <span class="patient-meta-chip"><i class="ri-drop-line"></i> Blood: ${p.bloodGroup || 'Unspecified'}</span>
    <span class="patient-meta-chip"><i class="ri-phone-line"></i> ${p.phone}</span>
    ${p.medicalInfo?.allergies?.length ? `<span class="patient-meta-chip" style="background: rgba(225, 29, 72, 0.25); color: #fecdd3;"><i class="ri-alert-line"></i> Allergies: ${p.medicalInfo.allergies.join(', ')}</span>` : ''}
    ${p.medicalInfo?.chronicConditions?.length ? `<span class="patient-meta-chip" style="background: rgba(245, 158, 11, 0.25); color: #fef3c7;"><i class="ri-heart-pulse-line"></i> Conditions: ${p.medicalInfo.chronicConditions.join(', ')}</span>` : ''}
  `;
  document.getElementById('bannerChips').innerHTML = chipsHtml;
}

function renderAppointments(list) {
  const tbody = document.getElementById('appointmentsList');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 2.5rem; color: var(--text-muted);"><i class="ri-calendar-line" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;"></i>No consultations on record yet. Click "Book New Appointment" to schedule one.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(a => {
    const docName = a.doctor ? `Dr. ${a.doctor.firstName} ${a.doctor.lastName}` : 'Unassigned';
    const spec = a.doctor?.specialization || a.department || 'General';
    const dStr = new Date(a.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const canCancel = a.status === 'Scheduled' || a.status === 'Confirmed';

    return `
      <tr>
        <td><strong>${a.appointmentId || 'APP'}</strong></td>
        <td>
          <div style="font-weight: 600; color: var(--text-main);">${docName}</div>
          <div style="font-size: 0.775rem; color: var(--text-muted);">${spec}</div>
        </td>
        <td>
          <div style="font-weight: 600;">${dStr}</div>
          <div style="font-size: 0.775rem; color: var(--text-muted);"><i class="ri-time-line"></i> ${a.startTime} - ${a.endTime}</div>
        </td>
        <td>
          <span style="font-weight: 500;">${a.type || 'Consultation'}</span>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${a.reason || ''}</div>
        </td>
        <td>${badge(a.status)}</td>
        <td style="text-align: right;">
          ${canCancel ? `
            <button class="btn btn-sm btn-danger" onclick="cancelAppointment('${a._id}')" title="Cancel this appointment">
              <i class="ri-close-circle-line"></i> Cancel
            </button>
          ` : '<span style="font-size: 0.75rem; color: var(--text-muted);">&mdash;</span>'}
        </td>
      </tr>
    `;
  }).join('');
}

async function cancelAppointment(id) {
  if (!confirm('Are you sure you want to cancel this appointment?')) return;
  try {
    await apiRequest(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: { status: 'Cancelled', cancelReason: 'Cancelled by patient from portal' }
    });
    showNotification('Appointment cancelled successfully', 'info');
    await loadPortalData();
  } catch (err) {
    showNotification(err.message || 'Error cancelling appointment', 'error');
  }
}

function renderRecords(records) {
  const container = document.getElementById('recordsContainer');
  if (!records.length) {
    container.innerHTML = `<div class="text-center" style="padding: 2.5rem; color: var(--text-muted);"><i class="ri-file-list-line" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;"></i>No formal clinical consultation records found yet.</div>`;
    return;
  }

  container.innerHTML = records.map(r => {
    const docName = r.doctor ? `Dr. ${r.doctor.firstName} ${r.doctor.lastName}` : 'Physician';
    const dStr = new Date(r.date || r.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const vitals = r.vitals || {};

    return `
      <div class="med-record-card">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
          <div>
            <span style="font-size: 0.75rem; font-weight: 700; color: var(--primary); text-transform: uppercase;">
              <i class="ri-shield-check-line"></i> Consultation Record: ${r.recordId || ''}
            </span>
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-top: 0.2rem;">
              ${r.diagnosis}
            </h3>
            <div style="font-size: 0.825rem; color: var(--text-muted); margin-top: 0.15rem;">
              Examined by <strong>${docName}</strong> (${r.doctor?.specialization || 'Attending'}) &bull; ${dStr}
            </div>
          </div>
        </div>

        ${r.symptoms?.length ? `
          <div style="margin: 0.75rem 0;">
            <div style="font-size: 0.75rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase;">Presenting Symptoms</div>
            <div style="display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.35rem;">
              ${r.symptoms.map(s => `<span class="badge badge-info" style="font-size: 0.75rem;">${s}</span>`).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Recorded Vitals Grid -->
        <div class="vitals-grid">
          <div class="vital-item">
            <span class="vital-label"><i class="ri-heart-pulse-line"></i> Blood Pressure</span>
            <span class="vital-val">${vitals.bloodPressure || '--'}</span>
          </div>
          <div class="vital-item">
            <span class="vital-label"><i class="ri-pulse-line"></i> Heart Rate</span>
            <span class="vital-val">${vitals.heartRate ? vitals.heartRate + ' bpm' : '--'}</span>
          </div>
          <div class="vital-item">
            <span class="vital-label"><i class="ri-temp-hot-line"></i> Temperature</span>
            <span class="vital-val">${vitals.temperature ? vitals.temperature + ' °F' : '--'}</span>
          </div>
          <div class="vital-item">
            <span class="vital-label"><i class="ri-scales-line"></i> Weight</span>
            <span class="vital-val">${vitals.weight ? vitals.weight + ' kg' : '--'}</span>
          </div>
          <div class="vital-item">
            <span class="vital-label"><i class="ri-lungs-line"></i> Oxygen SpO2</span>
            <span class="vital-val">${vitals.oxygenSaturation ? vitals.oxygenSaturation + ' %' : '--'}</span>
          </div>
        </div>

        ${r.treatmentPlan ? `
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: var(--radius-sm); padding: 0.75rem 1rem; margin-top: 0.75rem;">
            <strong style="color: #166534; font-size: 0.8rem; text-transform: uppercase; display: flex; align-items: center; gap: 0.35rem;">
              <i class="ri-check-double-line"></i> Treatment & Care Plan
            </strong>
            <p style="font-size: 0.875rem; color: #14532d; margin-top: 0.25rem;">${r.treatmentPlan}</p>
          </div>
        ` : ''}

        ${r.notes ? `
          <div style="margin-top: 0.65rem; font-size: 0.825rem; color: var(--text-muted);">
            <strong>Physician Notes:</strong> ${r.notes}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function renderPrescriptions(prescriptions) {
  const container = document.getElementById('prescriptionsContainer');
  if (!prescriptions.length) {
    container.innerHTML = `<div class="text-center" style="padding: 2.5rem; color: var(--text-muted);"><i class="ri-medicine-bottle-line" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;"></i>No prescriptions issued yet.</div>`;
    return;
  }

  container.innerHTML = prescriptions.map(rx => {
    const docName = rx.doctor ? `Dr. ${rx.doctor.firstName} ${rx.doctor.lastName}` : 'Physician';
    const dStr = new Date(rx.date || rx.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    return `
      <div class="med-record-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; border-bottom: 1px solid var(--border-subtle); padding-bottom: 0.75rem;">
          <div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--text-main); margin: 0;">Prescription: ${rx.prescriptionId || ''}</h3>
              ${badge(rx.status)}
            </div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.2rem;">
              Issued by <strong>${docName}</strong> &bull; Date: ${dStr}
            </div>
          </div>
          <button class="btn btn-sm btn-secondary" onclick="printPrescriptionCard('${rx._id}')">
            <i class="ri-printer-line"></i> Print Rx
          </button>
        </div>

        <div class="table-responsive">
          <table class="table" style="font-size: 0.85rem;">
            <thead>
              <tr style="background: #f8fafc;">
                <th>Medicine / Formulation</th>
                <th>Dosage</th>
                <th>Frequency</th>
                <th>Duration</th>
                <th>Instructions</th>
              </tr>
            </thead>
            <tbody>
              ${rx.medicines.map(m => `
                <tr>
                  <td><strong>${m.name}</strong></td>
                  <td>${m.dosage}</td>
                  <td><span class="badge badge-info">${m.frequency}</span></td>
                  <td>${m.duration}</td>
                  <td><span style="color: var(--text-muted);">${m.instructions || 'As directed'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        ${rx.notes ? `
          <div style="margin-top: 0.85rem; padding: 0.65rem 0.85rem; background: #fffbeb; border-radius: var(--radius-sm); font-size: 0.825rem; color: #92400e;">
            <i class="ri-information-line"></i> <strong>Physician Notes:</strong> ${rx.notes}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function printPrescriptionCard(id) {
  window.print();
}

function renderBilling(bills) {
  const tbody = document.getElementById('billsList');
  if (!bills.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 2.5rem; color: var(--text-muted);"><i class="ri-wallet-3-line" style="font-size: 2rem; display: block; margin-bottom: 0.5rem;"></i>No invoices generated yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = bills.map(b => {
    const dStr = new Date(b.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    const itemsSummary = b.items?.map(i => `${i.description} ($${i.amount})`).join(', ') || 'Hospital Services';

    return `
      <tr>
        <td><strong>${b.billId || 'INV'}</strong></td>
        <td>${dStr}</td>
        <td>
          <div style="font-weight: 500;">${itemsSummary}</div>
          ${b.paymentMethod ? `<div style="font-size: 0.75rem; color: var(--text-muted);">Method: ${b.paymentMethod}</div>` : ''}
        </td>
        <td><strong style="color: var(--text-main); font-size: 0.95rem;">$${b.netAmount.toFixed(2)}</strong></td>
        <td>${badge(b.status)}</td>
        <td style="text-align: right;">
          <button class="btn btn-sm btn-secondary" onclick="window.print()">
            <i class="ri-file-text-line"></i> Statement
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* Modal and Booking Logic */
function openBookModal() {
  const modal = document.getElementById('bookModal');
  modal.classList.remove('hidden');
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeBookModal() {
  const modal = document.getElementById('bookModal');
  modal.classList.remove('active');
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

async function loadDoctorsForBooking() {
  try {
    const res = await apiRequest('/doctors?status=active');
    doctorsList = res.data || [];
    const select = document.getElementById('bookDoctor');
    if (!select) return;

    select.innerHTML = '<option value="">Select a Doctor</option>' +
      doctorsList.map(d => `<option value="${d._id}">Dr. ${d.firstName} ${d.lastName} (${d.specialization} - Fee: $${d.consultationFee})</option>`).join('');
  } catch (err) {
    console.error('Error loading doctors for booking:', err);
  }
}

async function onDoctorOrDateChange() {
  const docId = document.getElementById('bookDoctor').value;
  const date = document.getElementById('bookDate').value;
  const slotSelect = document.getElementById('bookSlot');

  if (!docId || !date) {
    slotSelect.innerHTML = '<option value="">Select doctor & date first</option>';
    return;
  }

  slotSelect.innerHTML = '<option value="">Checking slots...</option>';

  try {
    const slots = await apiRequest(`/appointments/available-slots?doctorId=${docId}&date=${date}`);
    if (!slots.length) {
      slotSelect.innerHTML = '<option value="">No available slots on this day</option>';
      return;
    }

    slotSelect.innerHTML = '<option value="">Choose a slot</option>' +
      slots.map(s => `<option value="${s.startTime}-${s.endTime}">${s.startTime} - ${s.endTime}</option>`).join('');
  } catch (err) {
    slotSelect.innerHTML = '<option value="">Error loading slots</option>';
  }
}

async function handleBookSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('bookSubmitBtn');
  const errEl = document.getElementById('bookError');
  errEl.classList.add('hidden');

  const docId = document.getElementById('bookDoctor').value;
  const date = document.getElementById('bookDate').value;
  const slotVal = document.getElementById('bookSlot').value;
  const type = document.getElementById('bookType').value;
  const reason = document.getElementById('bookReason').value.trim();

  if (!slotVal) {
    errEl.textContent = 'Please choose an available time slot';
    errEl.classList.remove('hidden');
    return;
  }

  // slotVal is in format "HH:MM-HH:MM", split on the dash between the two times
  const slotParts = slotVal.match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/);
  const startTime = slotParts ? slotParts[1] : slotVal.split('-')[0];
  const endTime = slotParts ? slotParts[2] : slotVal.split('-').slice(1).join('-');
  btn.disabled = true;
  btn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Booking...';

  try {
    await apiRequest('/appointments', {
      method: 'POST',
      body: {
        doctor: docId,
        date,
        startTime,
        endTime,
        type,
        reason
      }
    });

    closeBookModal();
    showNotification('Consultation scheduled successfully!', 'success');
    document.getElementById('bookApptForm').reset();
    await loadPortalData();
  } catch (err) {
    errEl.textContent = err.message || 'Error booking consultation';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="ri-check-line"></i> Confirm Booking';
  }
}
