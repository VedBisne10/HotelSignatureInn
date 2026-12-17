import mongoose from 'mongoose';
import { REQUEST_STATUS } from '../../constants';
import { getActiveDepartmentsForRouting } from '../departments/departments.service';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { ServiceRequestModel } from '../requests/requests.model';
import { RoomModel } from '../rooms/rooms.model';
import {
  CollectionStorageInfo,
  DatabaseStorageStats,
  OperationsOverview,
} from './analytics.types';

const ATLAS_FREE_TIER_LIMIT_MB = 512;

const MAIN_SINGLE_HOTEL_COLLECTIONS = [
  'chatmessages',
  'departments',
  'employees',
  'guestsessions',
  'hoteltimings',
  'menuimages',
  'knowledgeitems',
  'qrcodes',
  'rooms',
  'servicerequests',
] as const;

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

export const getDatabaseStorageStats = async (): Promise<DatabaseStorageStats> => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return {
      limitMb: ATLAS_FREE_TIER_LIMIT_MB,
      usedMb: 0,
      dataSizeMb: 0,
      storageSizeMb: 0,
      indexSizeMb: 0,
      percentUsed: 0,
      collections: MAIN_SINGLE_HOTEL_COLLECTIONS.map((name) => ({
        name,
        count: 0,
        sizeBytes: 0,
        storageBytes: 0,
      })),
    };
  }

  const db = mongoose.connection.db;
  const dbStats = await db.stats();

  const collections: CollectionStorageInfo[] = [];
  for (const name of MAIN_SINGLE_HOTEL_COLLECTIONS) {
    try {
      const collStats = await db.command({ collStats: name });
      collections.push({
        name,
        count: Number(collStats.count || 0),
        sizeBytes: Number(collStats.size || 0),
        storageBytes: Number(collStats.storageSize || 0),
      });
    } catch {
      collections.push({ name, count: 0, sizeBytes: 0, storageBytes: 0 });
    }
  }

  const dataBytes = Number(dbStats.dataSize || 0);
  const storageBytes = Number(dbStats.storageSize || 0);
  const indexBytes = Number(dbStats.indexSize || 0);
  const usedBytes = storageBytes + indexBytes;

  const toMb = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 100) / 100;
  const usedMb = toMb(usedBytes);

  return {
    limitMb: ATLAS_FREE_TIER_LIMIT_MB,
    usedMb,
    dataSizeMb: toMb(dataBytes),
    storageSizeMb: toMb(storageBytes),
    indexSizeMb: toMb(indexBytes),
    percentUsed: Math.min(100, Math.round((usedMb / ATLAS_FREE_TIER_LIMIT_MB) * 1000) / 10),
    collections,
  };
};
