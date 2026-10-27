const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  seq: { type: Number, default: 0 }
});

counterSchema.statics.getNextId = async function (name, prefix) {
  const counter = await this.findOneAndUpdate(
    { name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return prefix + String(counter.seq).padStart(5, '0');
};

module.exports = mongoose.model('Counter', counterSchema);
