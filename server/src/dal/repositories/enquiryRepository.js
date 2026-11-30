import Enquiry from '../../models/Enquiry.js';

export const findEnquiries = async ({ filter = {}, skip = 0, limit = 20, sort = { createdAt: -1 } }) => {
  const [data, total] = await Promise.all([
    Enquiry.find(filter)
      .populate('notes.authorId', 'memberId')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter)
  ]);

  return { data, total };
};

export const findEnquiryById = async (id) => {
  return Enquiry.findById(id)
    .populate('notes.authorId', 'memberId')
    .lean();
};

export const updateEnquiryStatusAndAddNote = async (id, { status, noteEntry }) => {
  const updateOp = {};
  if (status) {
    updateOp.$set = { status };
  }
  if (noteEntry) {
    updateOp.$push = { notes: noteEntry };
  }

  return Enquiry.findByIdAndUpdate(id, updateOp, { new: true, runValidators: true })
    .populate('notes.authorId', 'memberId')
    .lean();
};

export const countEnquiriesByStatus = async () => {
  return Enquiry.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);
};
