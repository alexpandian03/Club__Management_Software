import * as enquiryService from '../dal/services/enquiryService.js';

export const listEnquiries = async (req, res, next) => {
  try {
    const result = await enquiryService.listEnquiries(req.query);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

export const getEnquiryById = async (req, res, next) => {
  try {
    const data = await enquiryService.getEnquiryById(req.params.id);
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const getEnquiryCounts = async (req, res, next) => {
  try {
    const data = await enquiryService.getEnquiryCounts();
    res.status(200).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
};

export const updateEnquiryStatus = async (req, res, next) => {
  try {
    const data = await enquiryService.updateEnquiryStatus(
      req.params.id,
      req.body,
      req.user
    );
    res.status(200).json({
      success: true,
      message: 'Enquiry status updated successfully.',
      data
    });
  } catch (err) {
    next(err);
  }
};
