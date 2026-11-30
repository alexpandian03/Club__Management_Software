import mongoose from 'mongoose';

const NewsArticleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Article title is required'],
      trim: true,
      maxlength: 120
    },
    slug: {
      type: String,
      required: [true, 'URL slug is required'],
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be URL-safe (lowercase letters, numbers, hyphens)']
    },
    featuredImageUrl: {
      type: String,
      default: '',
      trim: true
    },
    contentHtml: {
      type: String,
      required: [true, 'Article content HTML is required'],
      default: ''
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author user ID is required'],
      index: true
    },
    category: {
      type: String,
      default: 'News',
      trim: true,
      maxlength: 40
    },
    tags: {
      type: [String],
      default: []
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
NewsArticleSchema.index({ slug: 1 }, { unique: true });
NewsArticleSchema.index({ status: 1, publishedAt: -1 });
NewsArticleSchema.index({ category: 1, status: 1 });
NewsArticleSchema.index({ tags: 1 });

export default mongoose.models.NewsArticle || mongoose.model('NewsArticle', NewsArticleSchema);
