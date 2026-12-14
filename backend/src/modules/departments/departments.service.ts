import mongoose from 'mongoose';
import { DEFAULT_DEPARTMENTS, DEPARTMENTS, DepartmentCode } from '../../constants';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAllConnected } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { DepartmentModel } from './departments.model';
import {
  CreateDepartmentInput,
  UpdateDepartmentInput,
} from './departments.validation';

export interface RoutingDepartmentOption {
  code: string;
  name: string;
  description?: string;
}

export const slugifyDepartmentCode = (rawName: string): string => {
  const slug = rawName
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

  return slug.length >= 2 ? slug : `dept_${Date.now().toString(36).slice(-4)}`;
};

const canQueryDepartments = (): boolean => {
  return (
    mongoose.connection.readyState === 1 ||
    'mock' in (DepartmentModel.find as unknown as Record<string, unknown>)
  );
};

export const listDepartments = async (includeInactive = false) => {
  if (!canQueryDepartments()) {
    return DEFAULT_DEPARTMENTS.map((d) => ({ ...d, isActive: true }));
  }

  const filter = includeInactive ? {} : { isActive: true };
  let docs = await DepartmentModel.find(filter).sort({ name: 1 });

  // Bootstrap initial hotel departments automatically on a fresh empty database
  if (
    docs.length === 0 &&
    mongoose.connection.readyState === 1 &&
    !('mock' in (DepartmentModel.find as unknown as Record<string, unknown>))
  ) {
    const totalCount = await DepartmentModel.countDocuments();
    if (totalCount === 0) {
      await DepartmentModel.insertMany(
        DEFAULT_DEPARTMENTS.map((d) => ({ ...d, isActive: true })),
        { ordered: false }
      ).catch(() => undefined);
      docs = await DepartmentModel.find(filter).sort({ name: 1 });
    }
  }

  return docs;
};

export const getActiveDepartmentsForRouting = async (): Promise<RoutingDepartmentOption[]> => {
  const active = await listDepartments(false);
  const mapped: RoutingDepartmentOption[] = active.map((d) => ({
    code: d.code,
    name: d.name,
    description: d.description || undefined,
  }));

  if (mapped.length === 0) {
    return DEFAULT_DEPARTMENTS.map((d) => ({
      code: d.code,
      name: d.name,
      description: d.description || undefined,
    }));
  }

  // Always guarantee Reception exists as the universal escalation/fallback target
  if (!mapped.some((d) => d.code === DEPARTMENTS.RECEPTION)) {
    mapped.push({
      code: DEPARTMENTS.RECEPTION,
      name: 'Reception & Front Desk',
    });
  }

  return mapped;
};

export const createDepartment = async (input: CreateDepartmentInput) => {
  const code = (input.code || slugifyDepartmentCode(input.name)).toLowerCase();

  const existing = await DepartmentModel.findOne({ code });
  if (existing) {
    throw new AppError(
      `A department with code '${code}' already exists.`,
      409,
      'DEPARTMENT_ALREADY_EXISTS'
    );
  }

  const created = await DepartmentModel.create({
    code,
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    contactExtension: input.contactExtension?.trim() || undefined,
    isActive: true,
  });

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'departments',
    updatedAt: new Date().toISOString(),
  });

  return created;
};

export const updateDepartmentByCode = async (
  code: DepartmentCode,
  input: UpdateDepartmentInput
) => {
  if (code === DEPARTMENTS.RECEPTION && input.isActive === false) {
    throw new AppError(
      'Reception cannot be disabled because it acts as the front-desk escalation target.',
      400,
      'CANNOT_DISABLE_RECEPTION'
    );
  }

  const dept = await DepartmentModel.findOneAndUpdate({ code }, input, {
    new: true,
    runValidators: true,
  });
  if (!dept) {
    throw new AppError(`Department '${code}' not found.`, 404, 'DEPARTMENT_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'departments',
    updatedAt: new Date().toISOString(),
  });

  return dept;
};

export const deleteDepartmentByCode = async (code: DepartmentCode) => {
  if (code === DEPARTMENTS.RECEPTION) {
    throw new AppError(
      'Reception cannot be deleted because it acts as the front-desk escalation target.',
      400,
      'CANNOT_DELETE_RECEPTION'
    );
  }

  const deleted = await DepartmentModel.findOneAndDelete({ code });
  if (!deleted) {
    throw new AppError(`Department '${code}' not found.`, 404, 'DEPARTMENT_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'departments',
    updatedAt: new Date().toISOString(),
  });

  return { code, deleted: true };
};
