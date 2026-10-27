const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Prescription = require('../models/Prescription');
const Doctor = require('../models/Doctor');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

// GET /api/prescriptions
router.get('/', protect, authorize('admin', 'doctor', 'pharmacist', 'patient'), async (req, res) => {
  try {
    const { patient, doctor, status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (patient) query.patient = patient;
    if (doctor) query.doctor = doctor;
    if (status) query.status = status;

    if (req.user.role === 'doctor' && req.user.linkedDoctor) {
      query.doctor = req.user.linkedDoctor;
    }

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient) {
        return res.json({ data: [], pagination: { total: 0, page: 1, pages: 0, limit: parseInt(limit) } });
      }
      query.patient = req.user.linkedPatient;
    }

    const total = await Prescription.countDocuments(query);
    const prescriptions = await Prescription.find(query)
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: prescriptions,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching prescriptions' });
  }
});

// GET /api/prescriptions/:id
router.get('/:id', protect, authorize('admin', 'doctor', 'pharmacist', 'patient'), async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('patient', 'firstName lastName patientId dateOfBirth gender phone')
      .populate('doctor', 'firstName lastName specialization employeeId')
      .populate('medicines.medicine', 'name genericName');
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || prescription.patient._id.toString() !== req.user.linkedPatient.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only view your own prescriptions' });
      }
    }

    res.json(prescription);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching prescription' });
  }
});

// POST /api/prescriptions
router.post('/', protect, authorize('doctor'), [
  body('patient').notEmpty().withMessage('Patient is required'),
  body('medicines').isArray({ min: 1 }).withMessage('At least one medicine is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    let doctorId = req.user.linkedDoctor;
    if (!doctorId) {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      if (doctor) doctorId = doctor._id;
      else return res.status(400).json({ message: 'No doctor profile linked to your account' });
    }

    const prescription = await Prescription.create({
      ...req.body,
      doctor: doctorId,
      createdBy: req.user._id
    });

    await Activity.create({ type: 'prescription_created', message: `Prescription ${prescription.prescriptionId} created`, user: req.user._id, relatedModel: 'Prescription', relatedId: prescription._id });

    const populated = await Prescription.findById(prescription._id)
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create prescription error:', error);
    res.status(500).json({ message: 'Error creating prescription' });
  }
});

// PUT /api/prescriptions/:id
router.put('/:id', protect, authorize('doctor'), async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    if (prescription.createdBy && prescription.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creating doctor can edit this prescription' });
    }

    const updated = await Prescription.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
      .populate('patient', 'firstName lastName patientId')
      .populate('doctor', 'firstName lastName specialization');
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Error updating prescription' });
  }
});

module.exports = router;
