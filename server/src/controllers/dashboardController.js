import { getDashboardSummary as getDashboardSummaryService } from '../dal/services/dashboardService.js';

export const getDashboardSummary = async (req, res, next) => {
  try {
    const result = await getDashboardSummaryService(req.user);
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};
