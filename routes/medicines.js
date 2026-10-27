const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Medicine = require('../models/Medicine');
const Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleAuth');

async function logActivity(type, message, userId, relatedModel, relatedId) {
  try { await Activity.create({ type, message, user: userId, relatedModel, relatedId }); } catch (e) { console.error('Activity log error:', e.message); }
}

// GET /api/medicines
router.get('/', protect, async (req, res) => {
  try {
    const { search, category, status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (category) query.category = category;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { genericName: { $regex: search, $options: 'i' } },
        { medicineId: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Medicine.countDocuments(query);
    const medicines = await Medicine.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      data: medicines,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit), limit: parseInt(limit) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching medicines' });
  }
});

// GET /api/medicines/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ message: 'Medicine not found' });
    res.json(medicine);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching medicine' });
  }
});

// POST /api/medicines
router.post('/', protect, authorize('admin', 'pharmacist'), [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('category').notEmpty().withMessage('Category is required'),
  body('unitPrice').isNumeric().withMessage('Unit price is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const medicine = await Medicine.create(req.body);
    await logActivity('medicine_added', `Medicine ${medicine.name} (${medicine.medicineId}) added`, req.user._id, 'Medicine', medicine._id);
    res.status(201).json(medicine);
  } catch (error) {
    console.error('Create medicine error:', error);
    res.status(500).json({ message: 'Error creating medicine' });
  }
});

// PUT /api/medicines/:id
router.put('/:id', protect, authorize('admin', 'pharmacist'), async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData.medicineId;

    const medicine = await Medicine.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!medicine) return res.status(404).json({ message: 'Medicine not found' });
    res.json(medicine);
  } catch (error) {
    res.status(500).json({ message: 'Error updating medicine' });
  }
});

// DELETE /api/medicines/:id (soft delete)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(req.params.id, { status: 'Discontinued' }, { new: true });
    if (!medicine) return res.status(404).json({ message: 'Medicine not found' });
    res.json({ message: 'Medicine discontinued successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error discontinuing medicine' });
  }
});

// PATCH /api/medicines/:id/stock
router.patch('/:id/stock', protect, authorize('admin', 'pharmacist'), async (req, res) => {
  try {
    const { quantity, operation } = req.body;
    if (!quantity || !operation) return res.status(400).json({ message: 'Quantity and operation are required' });

    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ message: 'Medicine not found' });

    if (operation === 'add') {
      medicine.stockQuantity += parseInt(quantity);
    } else if (operation === 'subtract') {
      medicine.stockQuantity = Math.max(0, medicine.stockQuantity - parseInt(quantity));
    } else {
      return res.status(400).json({ message: 'Operation must be "add" or "subtract"' });
    }

    // Update status based on stock
    if (medicine.stockQuantity === 0) medicine.status = 'Out of Stock';
    else if (medicine.status === 'Out of Stock') medicine.status = 'Available';

    await medicine.save();

    // Log if low stock
    if (medicine.stockQuantity <= medicine.reorderLevel && medicine.stockQuantity > 0) {
      await logActivity('medicine_low_stock', `${medicine.name} stock is low (${medicine.stockQuantity} remaining)`, req.user._id, 'Medicine', medicine._id);
    }

    res.json(medicine);
  } catch (error) {
    res.status(500).json({ message: 'Error updating stock' });
  }
});

module.exports = router;
