import mongoose from 'mongoose';

const RoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Role name is required'],
      unique: true,
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200
    },
    permissions: {
      type: [String],
      default: [],
      required: true
    },
    isSystemRole: {
      type: Boolean,
      default: false,
      required: true
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.models.Role || mongoose.model('Role', RoleSchema);
