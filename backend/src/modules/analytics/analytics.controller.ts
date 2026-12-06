import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { getOperationsOverview } from './analytics.service';

export const getOperationsOverviewController = asyncHandler(
  async (_req: Request, res: Response) => {
    const overview = await getOperationsOverview();
    return sendSuccess(res, overview, 'Operations overview retrieved');
  }
);
