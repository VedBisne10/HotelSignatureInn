import { REQUEST_STATUS } from '../../constants';
import { getActiveDepartmentsForRouting } from '../departments/departments.service';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { ServiceRequestModel } from '../requests/requests.model';
import { RoomModel } from '../rooms/rooms.model';
import { OperationsOverview } from './analytics.types';

export const getOperationsOverview = async (): Promise<OperationsOverview> => {
  const [
    activeStaysCount,
    availableRooms,
    occupiedRooms,
    maintenanceRooms,
    pendingRequests,
    inProgressRequests,
    completedRequests,
    receptionFallbackOpenCount,
    openDeptAgg,
    activeDepartments,
  ] = await Promise.all([
    GuestSessionModel.countDocuments({ status: 'active' }),
    RoomModel.countDocuments({ isActive: true, status: 'available' }),
    RoomModel.countDocuments({ isActive: true, status: 'occupied' }),
    RoomModel.countDocuments({ isActive: true, status: 'maintenance' }),
    ServiceRequestModel.countDocuments({ status: REQUEST_STATUS.PENDING }),
    ServiceRequestModel.countDocuments({ status: REQUEST_STATUS.IN_PROGRESS }),
    ServiceRequestModel.countDocuments({ status: REQUEST_STATUS.COMPLETED }),
    ServiceRequestModel.countDocuments({
      isFallbackToReception: true,
      status: { $in: [REQUEST_STATUS.PENDING, REQUEST_STATUS.IN_PROGRESS] },
    }),
    ServiceRequestModel.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          status: { $in: [REQUEST_STATUS.PENDING, REQUEST_STATUS.IN_PROGRESS] },
        },
      },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]),
    getActiveDepartmentsForRouting(),
  ]);

  const openRequestsByDepartment: Record<string, number> = {};
  for (const dept of activeDepartments) {
    openRequestsByDepartment[dept.code] = 0;
  }
  for (const row of openDeptAgg) {
    if (row._id) {
      openRequestsByDepartment[row._id] = row.count;
    }
  }

  return {
    activeStaysCount,
    rooms: {
      available: availableRooms,
      occupied: occupiedRooms,
      maintenance: maintenanceRooms,
    },
    requestsByStatus: {
      pending: pendingRequests,
      in_progress: inProgressRequests,
      completed: completedRequests,
    },
    openRequestsByDepartment,
    receptionFallbackOpenCount,
  };
};
