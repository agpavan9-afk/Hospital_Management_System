const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Bill = require('../models/Bill');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

// GET /api/billing
router.get('/', protect, authorize('admin', 'receptionist', 'patient'), async (req, res) => {
  try {
    const { patient, status, search, page = 1, limit = 10 } = req.query;
    const query = {};

    if (patient) query.patient = patient;
    if (status) query.status = status;

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient) {
        return res.json({ data: [], pagination: { total: 0, page: 1, pages: 0, limit: parseInt(limit) } });
      }
      query.patient = req.user.linkedPatient;
    }

    const total = await Bill.countDocuments(query);
    const bills = await Bill.find(query)
      .populate('patient', 'firstName lastName patientId phone')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: bills,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bills' });
  }
});

// GET /api/billing/:id
router.get('/:id', protect, authorize('admin', 'receptionist', 'patient'), async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate('patient', 'firstName lastName patientId phone email address')
      .populate('appointment', 'appointmentId date');
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    if (req.user.role === 'patient') {
      if (!req.user.linkedPatient || bill.patient._id.toString() !== req.user.linkedPatient.toString()) {
        return res.status(403).json({ message: 'Access denied: You can only view your own bills' });
      }
    }

    res.json(bill);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bill' });
  }
});

// POST /api/billing
router.post('/', protect, authorize('admin', 'receptionist'), [
  body('patient').notEmpty().withMessage('Patient is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { items, discount = 0, tax = 0 } = req.body;

    // Calculate amounts
    const calculatedItems = items.map(item => ({
      ...item,
      amount: (item.quantity || 1) * item.unitPrice
    }));
    const totalAmount = calculatedItems.reduce((sum, item) => sum + item.amount, 0);
    const netAmount = totalAmount - discount + tax;

    const bill = await Bill.create({
      ...req.body,
      items: calculatedItems,
      totalAmount,
      discount,
      tax,
      netAmount,
      createdBy: req.user._id
    });

    await logActivity('bill_generated', `Bill ${bill.billId} generated for $${netAmount.toFixed(2)}`, req.user._id, 'Bill', bill._id);

    const populated = await Bill.findById(bill._id)
      .populate('patient', 'firstName lastName patientId');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create bill error:', error);
    res.status(500).json({ message: 'Error creating bill' });
  }
});

// PUT /api/billing/:id
router.put('/:id', protect, authorize('admin', 'receptionist'), async (req, res) => {
  try {
    const { items, discount = 0, tax = 0 } = req.body;

    if (items) {
      const calculatedItems = items.map(item => ({
        ...item,
        amount: (item.quantity || 1) * item.unitPrice
      }));
      const totalAmount = calculatedItems.reduce((sum, item) => sum + item.amount, 0);
      req.body.items = calculatedItems;
      req.body.totalAmount = totalAmount;
      req.body.netAmount = totalAmount - (discount || 0) + (tax || 0);
    }

    const bill = await Bill.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
      .populate('patient', 'firstName lastName patientId');
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    res.json(bill);
  } catch (error) {
    res.status(500).json({ message: 'Error updating bill' });
  }
});

// PATCH /api/billing/:id/payment
router.patch('/:id/payment', protect, authorize('admin', 'receptionist'), async (req, res) => {
  try {
    const { amount, paymentMethod } = req.body;
    if (!amount || !paymentMethod) return res.status(400).json({ message: 'Amount and payment method are required' });

    const bill = await Bill.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    bill.paidAmount = (bill.paidAmount || 0) + parseFloat(amount);
    bill.paymentMethod = paymentMethod;
    bill.paymentDate = new Date();

    if (bill.paidAmount >= bill.netAmount) {
      bill.status = 'Paid';
      bill.paidAmount = bill.netAmount;
    } else {
      bill.status = 'Partially Paid';
    }

    await bill.save();
    await logActivity('bill_paid', `Payment of $${parseFloat(amount).toFixed(2)} recorded for bill ${bill.billId}`, req.user._id, 'Bill', bill._id);

    res.json(bill);
  } catch (error) {
    res.status(500).json({ message: 'Error recording payment' });
  }
});

module.exports = router;
