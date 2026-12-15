import { DepartmentCode, ROLES } from '../../constants';
import { AppError } from '../../utils/apiResponse';
import { EmployeeModel, hashStaffPassword, IEmployeeDocument } from './employees.model';
import { CreateEmployeeInput, UpdateEmployeeInput } from './employees.validation';

const sanitizeEmployee = (doc: IEmployeeDocument) => ({
  id: String(doc._id),
  name: doc.name,
  email: doc.email,
  role: doc.role,
  department: doc.department,
  phone: doc.phone,
  isActive: doc.isActive,
  lastLoginAt: doc.lastLoginAt,
  createdAt: doc.createdAt,
});

export const getEmployeeById = async (employeeId: string) => {
  const doc = await EmployeeModel.findById(employeeId);
  if (!doc) {
    throw new AppError('Staff member not found.', 404, 'EMPLOYEE_NOT_FOUND');
  }
  return sanitizeEmployee(doc);
};

export const listEmployees = async (filters: {
  role?: string;
  department?: string;
  includeInactive?: boolean;
}) => {
  const query: Record<string, unknown> = {};
  if (filters.role) query.role = filters.role;
  if (filters.department) query.department = filters.department;
  if (!filters.includeInactive) query.isActive = true;

  const docs = await EmployeeModel.find(query).sort({ role: 1, name: 1 });
  return docs.map(sanitizeEmployee);
};

export const createEmployee = async (input: CreateEmployeeInput) => {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await EmployeeModel.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('A staff member with this email already exists.', 409, 'DUPLICATE_EMAIL');
  }

  const passwordHash = await hashStaffPassword(input.password);
  const created = await EmployeeModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: input.role,
    department: input.department as DepartmentCode | undefined,
    phone: input.phone?.trim(),
    isActive: true,
  });

  return sanitizeEmployee(created);
};

export const updateEmployee = async (
  employeeId: string,
  input: UpdateEmployeeInput,
  actingAdminId?: string
) => {
  if (actingAdminId && employeeId === actingAdminId && input.isActive === false) {
    throw new AppError(
      'You cannot deactivate your own active administrator account.',
      400,
      'CANNOT_DEACTIVATE_SELF'
    );
  }

  const employee = await EmployeeModel.findById(employeeId).select('+passwordHash');
  if (!employee) {
    throw new AppError('Staff member not found.', 404, 'EMPLOYEE_NOT_FOUND');
  }

  const nextRole = input.role ?? employee.role;
  const nextDept = (input.department as DepartmentCode | undefined) ?? employee.department;

  if (nextRole === ROLES.DEPARTMENT_STAFF && !nextDept) {
    throw new AppError(
      'Department is required when assigning department_staff role.',
      400,
      'DEPARTMENT_REQUIRED'
    );
  }

  if (input.name !== undefined) employee.name = input.name.trim();
  if (input.role !== undefined) employee.role = input.role;
  if (input.department !== undefined) {
    employee.department = input.department as DepartmentCode;
  }
  if (input.phone !== undefined) employee.phone = input.phone.trim();
  if (input.isActive !== undefined) employee.isActive = input.isActive;
  if (input.password) {
    employee.passwordHash = await hashStaffPassword(input.password);
  }

  await employee.save();
  return sanitizeEmployee(employee);
};
