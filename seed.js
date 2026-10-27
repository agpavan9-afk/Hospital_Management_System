require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Patient = require('./models/Patient');
const Doctor = require('./models/Doctor');
const Medicine = require('./models/Medicine');
const Appointment = require('./models/Appointment');
const Counter = require('./models/Counter');

const MedicalRecord = require('./models/MedicalRecord');
const Prescription = require('./models/Prescription');
const Bill = require('./models/Bill');

async function seed() {
  await connectDB();
  console.log('Clearing existing data...');
  await Promise.all([
    User.deleteMany({}), Patient.deleteMany({}), Doctor.deleteMany({}),
    Medicine.deleteMany({}), Appointment.deleteMany({}), Counter.deleteMany({}),
    MedicalRecord.deleteMany({}), Prescription.deleteMany({}), Bill.deleteMany({})
  ]);

  // Create Admin
  const admin = await User.create({
    username: 'admin', email: 'admin@hospital.com', password: 'admin123',
    role: 'admin', firstName: 'Admin', lastName: 'User'
  });

  // Create Receptionist
  const receptionist = await User.create({
    username: 'receptionist', email: 'reception@hospital.com', password: 'recep123',
    role: 'receptionist', firstName: 'Sarah', lastName: 'Johnson'
  });

  // Create Pharmacist
  const pharmacist = await User.create({
    username: 'pharmacist', email: 'pharma@hospital.com', password: 'pharma123',
    role: 'pharmacist', firstName: 'Mike', lastName: 'Wilson'
  });

  // Create Doctors
  const doctorsData = [
    { firstName: 'John', lastName: 'Smith', email: 'john.smith@hospital.com', phone: '555-0101', gender: 'Male', specialization: 'Cardiologist', department: 'Cardiology', qualifications: ['MBBS', 'MD Cardiology'], experience: 15, consultationFee: 200, availability: [
      { day: 'Monday', startTime: '09:00', endTime: '17:00' }, { day: 'Tuesday', startTime: '09:00', endTime: '17:00' },
      { day: 'Wednesday', startTime: '09:00', endTime: '13:00' }, { day: 'Thursday', startTime: '09:00', endTime: '17:00' },
      { day: 'Friday', startTime: '09:00', endTime: '15:00' }
    ]},
    { firstName: 'Emily', lastName: 'Davis', email: 'emily.davis@hospital.com', phone: '555-0102', gender: 'Female', specialization: 'Pediatrician', department: 'Pediatrics', qualifications: ['MBBS', 'MD Pediatrics'], experience: 10, consultationFee: 150, availability: [
      { day: 'Monday', startTime: '10:00', endTime: '18:00' }, { day: 'Tuesday', startTime: '10:00', endTime: '18:00' },
      { day: 'Wednesday', startTime: '10:00', endTime: '18:00' }, { day: 'Thursday', startTime: '10:00', endTime: '14:00' },
      { day: 'Friday', startTime: '10:00', endTime: '16:00' }
    ]},
    { firstName: 'Robert', lastName: 'Chen', email: 'robert.chen@hospital.com', phone: '555-0103', gender: 'Male', specialization: 'Neurologist', department: 'Neurology', qualifications: ['MBBS', 'DM Neurology'], experience: 20, consultationFee: 250, availability: [
      { day: 'Monday', startTime: '08:00', endTime: '14:00' }, { day: 'Wednesday', startTime: '08:00', endTime: '14:00' },
      { day: 'Friday', startTime: '08:00', endTime: '14:00' }
    ]}
  ];

  const doctors = [];
  for (let i = 0; i < doctorsData.length; i++) {
    const d = doctorsData[i];
    const doctor = await Doctor.create(d);
    const user = await User.create({
      username: `dr.${d.firstName.toLowerCase()}`, email: d.email, password: 'doctor123',
      role: 'doctor', firstName: d.firstName, lastName: d.lastName, linkedDoctor: doctor._id
    });
    doctor.userId = user._id;
    await doctor.save();
    doctors.push(doctor);
  }

  // Create Patients
  const patientsData = [
    { firstName: 'Alice', lastName: 'Brown', dateOfBirth: new Date('1990-05-15'), gender: 'Female', bloodGroup: 'A+', phone: '555-1001', email: 'alice@email.com', address: { street: '123 Main St', city: 'Springfield', state: 'IL', zipCode: '62701' }, emergencyContact: { name: 'Bob Brown', relationship: 'Spouse', phone: '555-1002' }, medicalInfo: { allergies: ['Penicillin'], chronicConditions: ['Asthma'], currentMedications: ['Albuterol'] } },
    { firstName: 'Charlie', lastName: 'Wilson', dateOfBirth: new Date('1985-08-22'), gender: 'Male', bloodGroup: 'O+', phone: '555-1003', email: 'charlie@email.com', address: { street: '456 Oak Ave', city: 'Springfield', state: 'IL', zipCode: '62702' }, emergencyContact: { name: 'Diana Wilson', relationship: 'Wife', phone: '555-1004' } },
    { firstName: 'Diana', lastName: 'Martinez', dateOfBirth: new Date('1978-12-03'), gender: 'Female', bloodGroup: 'B+', phone: '555-1005', email: 'diana@email.com', address: { street: '789 Pine Rd', city: 'Springfield', state: 'IL', zipCode: '62703' }, medicalInfo: { allergies: ['Sulfa drugs'], chronicConditions: ['Hypertension', 'Diabetes'], currentMedications: ['Metformin', 'Lisinopril'] } },
    { firstName: 'Edward', lastName: 'Taylor', dateOfBirth: new Date('2015-03-10'), gender: 'Male', bloodGroup: 'AB+', phone: '555-1006', email: 'edward.parent@email.com', address: { street: '321 Elm St', city: 'Springfield', state: 'IL', zipCode: '62704' }, emergencyContact: { name: 'Frank Taylor', relationship: 'Father', phone: '555-1007' } },
    { firstName: 'Grace', lastName: 'Anderson', dateOfBirth: new Date('1995-07-28'), gender: 'Female', bloodGroup: 'O-', phone: '555-1008', email: 'grace@email.com', address: { street: '654 Maple Dr', city: 'Springfield', state: 'IL', zipCode: '62705' } }
  ];

  const patients = [];
  for (const p of patientsData) {
    const patient = await Patient.create({ ...p, registeredBy: admin._id });
    patients.push(patient);
  }

  // Create Medicines
  const medicinesData = [
    { name: 'Amoxicillin', genericName: 'Amoxicillin', category: 'Capsule', manufacturer: 'PharmaCorp', unitPrice: 15.99, stockQuantity: 500, reorderLevel: 100, batchNumber: 'AMX-2024-001', description: 'Antibiotic for bacterial infections' },
    { name: 'Paracetamol', genericName: 'Acetaminophen', category: 'Tablet', manufacturer: 'MediPharma', unitPrice: 5.99, stockQuantity: 1000, reorderLevel: 200, batchNumber: 'PCM-2024-001', description: 'Pain reliever and fever reducer', requiresPrescription: false },
    { name: 'Omeprazole', genericName: 'Omeprazole', category: 'Capsule', manufacturer: 'GastroMed', unitPrice: 22.50, stockQuantity: 300, reorderLevel: 50, batchNumber: 'OMP-2024-001', description: 'Proton pump inhibitor for acid reflux' },
    { name: 'Metformin', genericName: 'Metformin HCl', category: 'Tablet', manufacturer: 'DiabeCare', unitPrice: 12.00, stockQuantity: 400, reorderLevel: 80, batchNumber: 'MET-2024-001', description: 'Oral diabetes medicine' },
    { name: 'Lisinopril', genericName: 'Lisinopril', category: 'Tablet', manufacturer: 'CardioPharm', unitPrice: 18.75, stockQuantity: 350, reorderLevel: 60, batchNumber: 'LIS-2024-001', description: 'ACE inhibitor for blood pressure' },
    { name: 'Albuterol Inhaler', genericName: 'Albuterol Sulfate', category: 'Inhaler', manufacturer: 'BreathEasy', unitPrice: 45.00, stockQuantity: 150, reorderLevel: 30, batchNumber: 'ALB-2024-001', description: 'Bronchodilator for asthma' },
    { name: 'Ibuprofen', genericName: 'Ibuprofen', category: 'Tablet', manufacturer: 'PainFree', unitPrice: 8.99, stockQuantity: 800, reorderLevel: 150, batchNumber: 'IBU-2024-001', description: 'NSAID for pain and inflammation', requiresPrescription: false },
    { name: 'Cetirizine', genericName: 'Cetirizine HCl', category: 'Tablet', manufacturer: 'AllergyMed', unitPrice: 10.50, stockQuantity: 30, reorderLevel: 50, batchNumber: 'CET-2024-001', description: 'Antihistamine for allergies', requiresPrescription: false },
    { name: 'Azithromycin', genericName: 'Azithromycin', category: 'Tablet', manufacturer: 'PharmaCorp', unitPrice: 25.00, stockQuantity: 200, reorderLevel: 40, batchNumber: 'AZI-2024-001', description: 'Antibiotic for respiratory infections' },
    { name: 'Vitamin D3', genericName: 'Cholecalciferol', category: 'Supplement', manufacturer: 'VitaLife', unitPrice: 12.99, stockQuantity: 600, reorderLevel: 100, batchNumber: 'VD3-2024-001', description: 'Vitamin D supplement', requiresPrescription: false }
  ];

  for (const m of medicinesData) {
    await Medicine.create(m);
  }

  // Create sample appointments
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const appt1 = await Appointment.create({ patient: patients[0]._id, doctor: doctors[0]._id, date: today, startTime: '09:00', endTime: '09:30', department: 'Cardiology', type: 'Consultation', reason: 'Chest pain evaluation', status: 'Completed', createdBy: receptionist._id });
  const appt2 = await Appointment.create({ patient: patients[1]._id, doctor: doctors[0]._id, date: today, startTime: '10:00', endTime: '10:30', department: 'Cardiology', type: 'Follow-up', reason: 'Blood pressure follow-up', status: 'Scheduled', createdBy: receptionist._id });
  await Appointment.create({ patient: patients[3]._id, doctor: doctors[1]._id, date: today, startTime: '10:00', endTime: '10:30', department: 'Pediatrics', type: 'Routine Checkup', reason: 'Annual checkup', status: 'Scheduled', createdBy: receptionist._id });
  await Appointment.create({ patient: patients[2]._id, doctor: doctors[2]._id, date: tomorrow, startTime: '08:00', endTime: '08:30', department: 'Neurology', type: 'Consultation', reason: 'Persistent headaches', status: 'Scheduled', createdBy: receptionist._id });
  await Appointment.create({ patient: patients[4]._id, doctor: doctors[1]._id, date: tomorrow, startTime: '11:00', endTime: '11:30', department: 'Pediatrics', type: 'Consultation', reason: 'Fever and cold symptoms', status: 'Scheduled', createdBy: receptionist._id });

  // Create Patient User Accounts
  const patientAliceUser = await User.create({
    username: 'patient.alice', email: patients[0].email, password: 'patient123',
    role: 'patient', firstName: 'Alice', lastName: 'Brown', linkedPatient: patients[0]._id
  });

  const patientCharlieUser = await User.create({
    username: 'patient.charlie', email: patients[1].email, password: 'patient123',
    role: 'patient', firstName: 'Charlie', lastName: 'Wilson', linkedPatient: patients[1]._id
  });

  // Create Medical Record for Alice Brown
  const medRecord1 = await MedicalRecord.create({
    patient: patients[0]._id,
    doctor: doctors[0]._id,
    appointment: appt1._id,
    symptoms: ['Mild chest tightness', 'Occasional shortness of breath during exertion'],
    diagnosis: 'Mild Angina Pectoris / Essential Hypertension',
    treatmentPlan: 'Lifestyle modifications, low sodium diet, beta-blocker therapy, and routine ECG check in 4 weeks.',
    vitals: { bloodPressure: '135/88', heartRate: 78, temperature: 98.4, weight: 64, height: 165, oxygenSaturation: 98 },
    notes: 'Patient advised to avoid high strenuous exercises until cardiac stress test next month.',
    createdBy: doctors[0].userId
  });

  // Create Prescription for Alice Brown
  const allMeds = await Medicine.find();
  const paracetamol = allMeds.find(m => m.name === 'Paracetamol');
  const lisinopril = allMeds.find(m => m.name === 'Lisinopril');

  await Prescription.create({
    patient: patients[0]._id,
    doctor: doctors[0]._id,
    medicalRecord: medRecord1._id,
    appointment: appt1._id,
    medicines: [
      { medicine: lisinopril._id, name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily (morning)', duration: '30 days', instructions: 'Take with or without food' },
      { medicine: paracetamol._id, name: 'Paracetamol', dosage: '500mg', frequency: 'As needed for discomfort', duration: '5 days', instructions: 'Max 3 tablets daily' }
    ],
    notes: 'Drink plenty of water and maintain daily BP log.',
    status: 'Active',
    createdBy: doctors[0].userId
  });

  // Create Billing for Alice Brown (Paid) and Charlie Wilson (Pending)
  await Bill.create({
    patient: patients[0]._id,
    appointment: appt1._id,
    items: [
      { description: 'Cardiology Specialist Consultation', category: 'Consultation', quantity: 1, unitPrice: 200, amount: 200 },
      { description: 'Electrocardiogram (ECG)', category: 'Lab Test', quantity: 1, unitPrice: 85, amount: 85 }
    ],
    totalAmount: 285,
    discount: 15,
    tax: 13.5,
    netAmount: 283.5,
    status: 'Paid',
    paymentMethod: 'Card',
    paymentDate: new Date(),
    paidAmount: 283.5,
    createdBy: receptionist._id
  });

  await Bill.create({
    patient: patients[1]._id,
    appointment: appt2._id,
    items: [
      { description: 'Cardiology Consultation Follow-up', category: 'Consultation', quantity: 1, unitPrice: 150, amount: 150 }
    ],
    totalAmount: 150,
    discount: 0,
    tax: 7.5,
    netAmount: 157.5,
    status: 'Pending',
    paidAmount: 0,
    createdBy: receptionist._id
  });

  console.log('\n=========================================');
  console.log('  HMS Database Seeded Successfully!');
  console.log('=========================================');
  console.log('\nLogin Credentials:');
  console.log('---------------------------------------------------------');
  console.log('Role          Username           Password');
  console.log('---------------------------------------------------------');
  console.log('Admin         admin              admin123');
  console.log('Receptionist  receptionist       recep123');
  console.log('Pharmacist    pharmacist         pharma123');
  console.log('Doctor 1      dr.john            doctor123');
  console.log('Doctor 2      dr.emily           doctor123');
  console.log('Doctor 3      dr.robert          doctor123');
  console.log('Patient 1     patient.alice      patient123');
  console.log('Patient 2     patient.charlie    patient123');
  console.log('---------------------------------------------------------');
  console.log(`\nCreated: ${patients.length} patients, ${doctors.length} doctors, ${medicinesData.length} medicines, 5 appointments, 1 medical record, 1 prescription, 2 bills\n`);

  process.exit(0);
}

seed().catch(err => { console.error('Seed error:', err); process.exit(1); });
