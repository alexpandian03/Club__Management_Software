import mongoose from 'mongoose';

const CounterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true
    },
    seq: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'seq must be an integer'
      }
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.models.Counter || mongoose.model('Counter', CounterSchema);
