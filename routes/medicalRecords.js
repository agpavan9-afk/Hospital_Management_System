const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const MedicalRecord = require('../models/MedicalRecord');
const Doctor = require('../models/Doctor');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

// GET /api/medical-records
router.get('/', protect, authorize('admin', 'doctor', 'patient'), async (req, res) => {
  try {
    const { patient, page = 1, limit = 10 } = req.query;
    const query = {};

    if (patient) query.patient = patient;

    // Doctors see only their own records
    if (req.user.role === 'doctor' && req.user.linkedDoctor) {
      query.doctor = req.user.linkedDoctor;
    }

    // Patients see only their own records
    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient) {
        return res.json({ data: [], pagination: { total: 0, page: 1, pages: 0, limit: parseInt(limit) } });
      }
      query.patient = req.user.linkedPatient;
    }

    const total = await MedicalRecord.countDocuments(query);
    const records = await MedicalRecord.find(query)
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization')
      .populate('appointment', 'appointmentId date')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: records,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching medical records' });
  }
});

// GET /api/medical-records/:id
router.get('/:id', protect, authorize('admin', 'doctor', 'patient'), async (req, res) => {
  try {
    const record = await MedicalRecord.findById(req.params.id)
      .populate('patient', 'firstName lastName patientId dateOfBirth gender bloodGroup phone medicalInfo')
      .populate('doctor', 'firstName lastName specialization')
      .populate('appointment', 'appointmentId date startTime');
    if (!record) return res.status(404).json({ message: 'Medical record not found' });

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || record.patient._id.toString() !== req.user.linkedPatient.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only view your own medical record' });
      }
    }

    res.json(record);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching medical record' });
  }
});

// POST /api/medical-records
router.post('/', protect, authorize('doctor'), [
  body('patient').notEmpty().withMessage('Patient is required'),
  body('diagnosis').trim().notEmpty().withMessage('Diagnosis is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    // Find doctor linked to this user
    let doctorId = req.user.linkedDoctor;
    if (!doctorId) {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      if (doctor) doctorId = doctor._id;
      else return res.status(400).json({ message: 'No doctor profile linked to your account' });
    }

    const recordData = {
      ...req.body,
      doctor: doctorId,
      createdBy: req.user._id
    };

    if (typeof recordData.symptoms === 'string') {
      recordData.symptoms = recordData.symptoms.split(',').map(s => s.trim()).filter(Boolean);
    }

    const record = await MedicalRecord.create(recordData);
    await Activity.create({ type: 'prescription_created', message: `Medical record ${record.recordId} created`, user: req.user._id, relatedModel: 'MedicalRecord', relatedId: record._id });

    const populated = await MedicalRecord.findById(record._id)
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create medical record error:', error);
    res.status(500).json({ message: 'Error creating medical record' });
  }
});

// PUT /api/medical-records/:id
router.put('/:id', protect, authorize('doctor'), async (req, res) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Medical record not found' });

    // Only creating doctor can edit
    if (record.createdBy && record.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creating doctor can edit this record' });
    }

    const updateData = { ...req.body };
    delete updateData.recordId;
    if (typeof updateData.symptoms === 'string') {
      updateData.symptoms = updateData.symptoms.split(',').map(s => s.trim()).filter(Boolean);
    }

    const updated = await MedicalRecord.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true })
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Error updating medical record' });
  }
});

module.exports = router;
