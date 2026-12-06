import { DepartmentCode } from '../../constants';
import { AppError } from '../../utils/apiResponse';
import { DepartmentModel } from './departments.model';
import { UpdateDepartmentInput } from './departments.validation';

export const listDepartments = async (includeInactive = false) => {
  const filter = includeInactive ? {} : { isActive: true };
  return DepartmentModel.find(filter).sort({ name: 1 });
};

export const updateDepartmentByCode = async (
  code: DepartmentCode,
  input: UpdateDepartmentInput
) => {
  const dept = await DepartmentModel.findOneAndUpdate({ code }, input, {
    new: true,
    runValidators: true,
  });
  if (!dept) {
    throw new AppError(`Department '${code}' not found.`, 404, 'DEPARTMENT_NOT_FOUND');
  }
  return dept;
};
