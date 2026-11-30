import mongoose from 'mongoose';

const ButtonSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const SeoSchema = new mongoose.Schema(
  {
    metaTitle: { type: String, default: '', trim: true, maxlength: 70 },
    metaDescription: { type: String, default: '', trim: true, maxlength: 160 },
    ogImageUrl: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const DynamicPageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Page title is required'],
      trim: true,
      maxlength: 100
    },
    slug: {
      type: String,
      required: [true, 'URL slug is required'],
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be URL-safe (lowercase letters, numbers, hyphens)']
    },
    contentHtml: {
      type: String,
      required: [true, 'Content HTML is required'],
      default: ''
    },
    heroImageUrl: {
      type: String,
      default: '',
      trim: true
    },
    gallery: {
      type: [String],
      default: []
    },
    buttons: {
      type: [ButtonSchema],
      default: []
    },
    seo: {
      type: SeoSchema,
      default: () => ({})
    },
    status: {
      type: String,
      enum: ['Draft', 'Published', 'Archived'],
      default: 'Draft',
      required: true,
      index: true
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creating user ID is required']
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Indexes
DynamicPageSchema.index({ slug: 1 }, { unique: true });
DynamicPageSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.DynamicPage || mongoose.model('DynamicPage', DynamicPageSchema);
