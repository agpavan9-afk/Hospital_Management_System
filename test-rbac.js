require('dotenv').config();
const http = require('http');

async function request(path, options = {}) {
  const url = `http://localhost:3000${path}`;
  const headers = options.headers || {};
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (e) { json = text; }
  return { status: res.status, ok: res.ok, data: json };
}

async function runTests() {
  console.log('====================================================');
  console.log(' Starting End-to-End RBAC & Verification Test Suite');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(desc, condition, details = '') {
    if (condition) {
      console.log(`[PASS] ${desc}`);
      passed++;
    } else {
      console.error(`[FAIL] ${desc} - ${details}`);
      failed++;
    }
  }

  // 1. Test Logins for All 5 Roles
  console.log('--- 1. Authenticating All Roles ---');
  
  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'admin123' }
  });
  assert('Admin login succeeds', adminLogin.status === 200 && adminLogin.data.token && adminLogin.data.user.role === 'admin');
  const adminToken = adminLogin.data.token;

  const docLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'dr.john', password: 'doctor123' }
  });
  assert('Doctor login succeeds', docLogin.status === 200 && docLogin.data.token && docLogin.data.user.role === 'doctor');
  const docToken = docLogin.data.token;

  const recepLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'receptionist', password: 'recep123' }
  });
  assert('Receptionist login succeeds', recepLogin.status === 200 && recepLogin.data.token && recepLogin.data.user.role === 'receptionist');
  const recepToken = recepLogin.data.token;

  const pharmaLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'pharmacist', password: 'pharma123' }
  });
  assert('Pharmacist login succeeds', pharmaLogin.status === 200 && pharmaLogin.data.token && pharmaLogin.data.user.role === 'pharmacist');
  const pharmaToken = pharmaLogin.data.token;

  const patientLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'patient.alice', password: 'patient123' }
  });
  assert('Patient login succeeds', patientLogin.status === 200 && patientLogin.data.token && patientLogin.data.user.role === 'patient');
  const patientToken = patientLogin.data.token;

  // Invalid login check
  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'wrongpassword' }
  });
  assert('Invalid password rejected with 401', badLogin.status === 401);

  // 2. Test Admin Capabilities
  console.log('\n--- 2. Admin Privileges ---');
  const adminDash = await request('/api/dashboard/stats', { token: adminToken });
  assert('Admin accesses full dashboard stats', adminDash.status === 200 && adminDash.data.totalPatients > 0);

  const adminDoctors = await request('/api/doctors', { token: adminToken });
  assert('Admin views doctors directory', adminDoctors.status === 200 && adminDoctors.data.data.length > 0);

  // 3. Test Receptionist RBAC
  console.log('\n--- 3. Receptionist RBAC ---');
  const recepPatients = await request('/api/patients', { token: recepToken });
  assert('Receptionist accesses patients list', recepPatients.status === 200);

  const recepMedRecords = await request('/api/medical-records', { token: recepToken });
  assert('Receptionist blocked from medical records (403)', recepMedRecords.status === 403);

  // 4. Test Doctor RBAC & Data Isolation
  console.log('\n--- 4. Doctor RBAC & Scoped Data ---');
  const docAppts = await request('/api/appointments', { token: docToken });
  assert('Doctor gets their appointments', docAppts.status === 200);
  const allMatchDoc = docAppts.data.data.every(a => a.doctor._id === docLogin.data.user.linkedDoctor);
  assert('Doctor sees only their assigned appointments', allMatchDoc);

  const docRecords = await request('/api/medical-records', { token: docToken });
  assert('Doctor accesses medical records', docRecords.status === 200);

  const docBillingPost = await request('/api/billing', {
    method: 'POST',
    token: docToken,
    body: { patient: patientLogin.data.user.linkedPatient, items: [{ description: 'Test', amount: 50, unitPrice: 50 }] }
  });
  assert('Doctor blocked from creating bills (403)', docBillingPost.status === 403);

  // 5. Test Pharmacist RBAC
  console.log('\n--- 5. Pharmacist RBAC ---');
  const pharmaMeds = await request('/api/medicines', { token: pharmaToken });
  assert('Pharmacist accesses medicine inventory', pharmaMeds.status === 200);

  const pharmaRecords = await request('/api/medical-records', { token: pharmaToken });
  assert('Pharmacist blocked from clinical medical records (403)', pharmaRecords.status === 403);

  // 6. Test Patient RBAC & Data Isolation
  console.log('\n--- 6. Patient RBAC & Self-Service Portal ---');
  const patientProfile = await request('/api/patients/me', { token: patientToken });
  assert('Patient retrieves their own profile via /patients/me', patientProfile.status === 200 && patientProfile.data.patient.firstName === 'Alice');

  const patientAppts = await request('/api/appointments', { token: patientToken });
  assert('Patient retrieves only their own appointments', patientAppts.status === 200 && patientAppts.data.data.every(a => a.patient._id === patientLogin.data.user.linkedPatient));

  const patientRecords = await request('/api/medical-records', { token: patientToken });
  assert('Patient retrieves their own consultation records', patientRecords.status === 200 && patientRecords.data.data.every(r => r.patient._id === patientLogin.data.user.linkedPatient));

  const patientPrescriptions = await request('/api/prescriptions', { token: patientToken });
  assert('Patient retrieves their own prescriptions', patientPrescriptions.status === 200 && patientPrescriptions.data.data.length > 0);

  const patientBills = await request('/api/billing', { token: patientToken });
  assert('Patient retrieves their own invoices', patientBills.status === 200 && patientBills.data.data.every(b => b.patient._id === patientLogin.data.user.linkedPatient));

  const patientCreateDoc = await request('/api/doctors', {
    method: 'POST',
    token: patientToken,
    body: { firstName: 'Hacker', lastName: 'Doc' }
  });
  assert('Patient blocked from adding doctors (403)', patientCreateDoc.status === 403);

  console.log('\n====================================================');
  console.log(` Test Run Completed: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
