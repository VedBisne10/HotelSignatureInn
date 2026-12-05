import { RequestHandler } from 'express';
import { DepartmentCode, ROLES, UserRole } from '../constants';
import { AppError } from '../utils/apiResponse';

export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const currentRole: UserRole =
      req.auth.tokenType === 'guest' ? ROLES.GUEST : req.auth.role;

    if (!allowedRoles.includes(currentRole)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }

    return next();
  };
};

export const authorizeDepartments = (...allowedDepartments: DepartmentCode[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.staff) {
      return next(new AppError('Staff authentication required.', 403, 'FORBIDDEN'));
    }

    // Admin and Reception can manage/monitor across all departments
    if (req.staff.role === ROLES.ADMIN || req.staff.role === ROLES.RECEPTION) {
      return next();
    }

    if (!req.staff.department || !allowedDepartments.includes(req.staff.department)) {
      return next(
        new AppError('Access restricted to authorized department staff.', 403, 'DEPARTMENT_FORBIDDEN')
      );
    }

    return next();
  };
};
