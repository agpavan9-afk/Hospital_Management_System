const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Patient = require('../models/Patient');
const MedicalRecord = require('../models/MedicalRecord');
const Appointment = require('../models/Appointment');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

// GET /api/patients
router.get('/', protect, authorize('admin', 'receptionist', 'doctor'), async (req, res) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { patientId: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Patient.countDocuments(query);
    const patients = await Patient.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: patients,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching patients' });
  }
});

// GET /api/patients/me (logged-in patient's own profile and history)
router.get('/me', protect, authorize('patient'), async (req, res) => {
  try {
    if (!req.user.linkedPatient) {
      return res.status(404).json({ message: 'No patient record linked to this account' });
    }
    const patient = await Patient.findById(req.user.linkedPatient);
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const [records, appointments] = await Promise.all([
      MedicalRecord.find({ patient: patient._id }).populate('doctor', 'firstName lastName specialization').sort({ date: -1 }),
      Appointment.find({ patient: patient._id }).populate('doctor', 'firstName lastName specialization').sort({ date: -1 })
    ]);

    res.json({ patient, medicalRecords: records, appointments });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching patient profile' });
  }
});

// GET /api/patients/:id
router.get('/:id', protect, authorize('admin', 'receptionist', 'doctor', 'patient'), async (req, res) => {
  try {
    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || req.user.linkedPatient.toString() !== req.params.id) {
        return res.status(403).json({ message: 'Access denied: You can only view your own patient profile' });
      }
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching patient' });
  }
});

// POST /api/patients
router.post('/', protect, authorize('admin', 'receptionist'), [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
  body('dateOfBirth').notEmpty().withMessage('Date of birth is required'),
  body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Valid gender is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const patientData = { ...req.body, registeredBy: req.user._id };

    if (patientData.medicalInfo) {
      if (typeof patientData.medicalInfo.allergies === 'string') patientData.medicalInfo.allergies = patientData.medicalInfo.allergies.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof patientData.medicalInfo.chronicConditions === 'string') patientData.medicalInfo.chronicConditions = patientData.medicalInfo.chronicConditions.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof patientData.medicalInfo.currentMedications === 'string') patientData.medicalInfo.currentMedications = patientData.medicalInfo.currentMedications.split(',').map(s => s.trim()).filter(Boolean);
    }

    const patient = await Patient.create(patientData);
    await logActivity('patient_registered', `Patient ${patient.firstName} ${patient.lastName} (${patient.patientId}) registered`, req.user._id, 'Patient', patient._id);
    res.status(201).json(patient);
  } catch (error) {
    console.error('Create patient error:', error);
    res.status(500).json({ message: 'Error creating patient' });
  }
});

// PUT /api/patients/:id
router.put('/:id', protect, authorize('admin', 'receptionist'), async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData.patientId;

    if (updateData.medicalInfo) {
      if (typeof updateData.medicalInfo.allergies === 'string') updateData.medicalInfo.allergies = updateData.medicalInfo.allergies.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof updateData.medicalInfo.chronicConditions === 'string') updateData.medicalInfo.chronicConditions = updateData.medicalInfo.chronicConditions.split(',').map(s => s.trim()).filter(Boolean);
      if (typeof updateData.medicalInfo.currentMedications === 'string') updateData.medicalInfo.currentMedications = updateData.medicalInfo.currentMedications.split(',').map(s => s.trim()).filter(Boolean);
    }

    const patient = await Patient.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Error updating patient' });
  }
});

// DELETE /api/patients/:id (soft delete)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const patient = await Patient.findByIdAndUpdate(req.params.id, { status: 'inactive' }, { new: true });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    await logActivity('patient_registered', `Patient ${patient.firstName} ${patient.lastName} deactivated`, req.user._id, 'Patient', patient._id);
    res.json({ message: 'Patient deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deactivating patient' });
  }
});

// GET /api/patients/:id/history
router.get('/:id/history', protect, authorize('admin', 'doctor', 'patient'), async (req, res) => {
  try {
    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || req.user.linkedPatient.toString() !== req.params.id) {
        return res.status(403).json({ message: 'Access denied: You can only view your own history' });
      }
    }

    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const [records, appointments] = await Promise.all([
      MedicalRecord.find({ patient: req.params.id }).populate('doctor', 'firstName lastName specialization').sort({ date: -1 }),
      Appointment.find({ patient: req.params.id }).populate('doctor', 'firstName lastName specialization').sort({ date: -1 })
    ]);

    res.json({ patient, medicalRecords: records, appointments });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching patient history' });
  }
});

module.exports = router;
