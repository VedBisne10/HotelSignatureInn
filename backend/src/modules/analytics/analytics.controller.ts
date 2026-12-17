import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { getDatabaseStorageStats, getOperationsOverview } from './analytics.service';

export const getOperationsOverviewController = asyncHandler(
  async (_req: Request, res: Response) => {
    const overview = await getOperationsOverview();
    return sendSuccess(res, overview, 'Operations overview retrieved');
  }
);

export const getDatabaseStorageStatsController = asyncHandler(
  async (_req: Request, res: Response) => {
    const stats = await getDatabaseStorageStats();
    return sendSuccess(res, stats, 'Database storage metrics retrieved');
  }
);
