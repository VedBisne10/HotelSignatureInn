import React, { useCallback, useEffect, useState } from 'react';
import {
  Building,
  CheckCircle2,
  DoorClosed,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { DepartmentBadge } from '../../components/common/StatusBadge';
import { useDepartments } from '../../hooks/useDepartments';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  RoomRecord,
  StaffUser,
} from '../../types';

export const StaffAndRoomsTab: React.FC = () => {
  const { departments, reloadDepartments } = useDepartments();

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Dynamic Department form
  const [deptName, setDeptName] = useState('');
  const [deptDescription, setDeptDescription] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  // Staff creation form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'reception' | 'department_staff'>(
    'department_staff'
  );
  const [department, setDepartment] = useState<DepartmentCode>('housekeeping');

  // Room creation form
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState(1);
  const [roomType, setRoomType] = useState<'standard' | 'deluxe' | 'suite' | 'executive'>(
    'deluxe'
  );

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const loadData = useCallback(async () => {
    try {
      const [staffRes, roomsRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<StaffUser[]>>('/employees?includeInactive=true'),
        staffApi.get<ApiSuccessResponse<RoomRecord[]>>('/rooms'),
      ]);
      setStaffList(staffRes.data.data);
      setRooms(roomsRes.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load staff and rooms'));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (departments.length > 0 && !departments.some((d) => d.code === department)) {
      setDepartment(departments[0].code);
    }
  }, [departments, department]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDept(true);
    setError(null);
    try {
      await staffApi.post('/departments', {
        name: deptName.trim(),
        description: deptDescription.trim(),
      });
      setDeptName('');
      setDeptDescription('');
      await reloadDepartments();
      flashSuccess('Department created! GPT-6 Luna can now route guest requests directly to it.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create department'));
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async (code: string, label: string) => {
    if (!window.confirm(`Delete the "${label}" department from AI routing?`)) return;
    setError(null);
    try {
      await staffApi.delete(`/departments/${encodeURIComponent(code)}`);
      await reloadDepartments();
      flashSuccess(`Removed "${label}" department.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete department'));
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await staffApi.post('/employees', {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        department:
          role === 'department_staff'
            ? department
            : role === 'reception'
            ? 'reception'
            : undefined,
      });
      setName('');
      setEmail('');
      setPassword('');
      await loadData();
      flashSuccess('Staff account created.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create staff member'));
    }
  };

  const handleToggleStaffActive = async (staff: StaffUser) => {
    setError(null);
    try {
      await staffApi.patch(`/employees/${staff.id}`, {
        isActive: !staff.isActive,
      });
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update staff status'));
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await staffApi.post('/rooms', {
        roomNumber: roomNumber.trim(),
        floor: Number(floor),
        roomType,
      });
      setRoomNumber('');
      await loadData();
      flashSuccess(`Room ${roomNumber.trim()} added.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add room'));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* 1. Dynamic Hotel Departments (AI Intent Routing Targets) */}
      <div className="card-surface p-6 space-y-4 border-t-4 border-t-[#C89B3C]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Building className="h-5 w-5 text-[#C89B3C]" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                Hotel Departments — Dynamic AI Routing ({departments.length})
              </h3>
              <p className="text-xs text-neutral-600">
                GPT-6 Luna automatically understands guest intent and routes requests to any active
                department below (no hardcoded item lists).
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleCreateDepartment(e)}
          className="grid gap-3 sm:grid-cols-12 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-[#111111] mb-1">
              New Department Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              placeholder="e.g. Spa & Wellness, Valet, Laundry"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Optional Note for AI (Leave blank to let AI infer by name)
            </label>
            <input
              type="text"
              placeholder="Optional short note if needed..."
              value={deptDescription}
              onChange={(e) => setDeptDescription(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-3">
            <button type="submit" disabled={savingDept} className="btn-gold w-full !py-2.5 !text-xs">
              <Plus className="h-4 w-4" />
              {savingDept ? 'Adding...' : 'Add Department'}
            </button>
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-2">
          {departments.map((dept) => (
            <div
              key={dept.code}
              className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-3.5 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#111111] truncate">{dept.label}</span>
                  <span className="rounded bg-[#111111] px-2 py-0.5 text-[10px] font-mono font-bold text-[#F5D061]">
                    {dept.code}
                  </span>
                </div>
                {dept.description && (
                  <p className="text-[11px] text-neutral-600 truncate mt-0.5">{dept.description}</p>
                )}
              </div>

              {dept.code === 'reception' ? (
                <span className="shrink-0 rounded-full border border-[#DFC484] bg-[#FBF5E6] px-2 py-0.5 text-[10px] font-bold text-[#9A7018]">
                  Fallback Desk
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDeleteDepartment(dept.code, dept.label)}
                  className="btn-danger !p-1.5 shrink-0"
                  aria-label={`Delete ${dept.label}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Staff Accounts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleCreateStaff(e)}
          className="lg:col-span-5 card-surface p-6 space-y-3.5 h-fit border-t-4 border-t-[#C89B3C]"
        >
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <UserPlus className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">Add Staff Account</h3>
          </div>

          <input
            type="text"
            required
            placeholder="Full Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
          />
          <input
            type="email"
            required
            placeholder="Email Address *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (min 8 chars) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as 'admin' | 'reception' | 'department_staff')
              }
              className="input-field"
            >
              <option value="department_staff">Department Staff</option>
              <option value="reception">Reception</option>
              <option value="admin">Admin</option>
            </select>

            {role === 'department_staff' && (
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input-field"
              >
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button type="submit" className="btn-gold w-full py-3">
            Add Staff Member
          </button>
        </form>

        <div className="lg:col-span-7 card-surface p-6 space-y-3 border-t-4 border-t-[#111111]">
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <Users className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Staff Accounts ({staffList.length})
            </h3>
          </div>

          <div className="space-y-2.5">
            {staffList.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#111111]">{s.name}</span>
                    <span className="rounded bg-[#111111] px-2 py-0.5 text-[10px] font-bold uppercase text-[#F5D061]">
                      {s.role.replace('_', ' ')}
                    </span>
                    {s.department && <DepartmentBadge department={s.department} />}
                  </div>
                  <div className="text-xs text-neutral-600 mt-0.5">{s.email}</div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleStaffActive(s)}
                  className={
                    s.isActive !== false
                      ? 'btn-outline !py-1.5 !px-3 !text-xs'
                      : 'btn-danger !py-1.5 !px-3 !text-xs'
                  }
                >
                  {s.isActive !== false ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Rooms Inventory */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-3.5">
          <div className="flex items-center gap-2">
            <DoorClosed className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Hotel Rooms ({rooms.length})
            </h3>
          </div>

          <form onSubmit={(e) => void handleCreateRoom(e)} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder="Room # (e.g. 204)"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              className="input-field !w-36 !py-1.5"
            />
            <input
              type="number"
              min={0}
              max={100}
              placeholder="Floor"
              value={floor}
              onChange={(e) => setFloor(Number(e.target.value))}
              className="input-field !w-20 !py-1.5"
            />
            <select
              value={roomType}
              onChange={(e) =>
                setRoomType(e.target.value as 'standard' | 'deluxe' | 'suite' | 'executive')
              }
              className="input-field !w-auto !py-1.5"
            >
              <option value="standard">Standard</option>
              <option value="deluxe">Deluxe</option>
              <option value="executive">Executive</option>
              <option value="suite">Suite</option>
            </select>
            <button type="submit" className="btn-black !py-1.5 !px-4 !text-xs">
              + Add Room
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {rooms.map((room) => (
            <div
              key={room._id}
              className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] p-3.5 text-center"
            >
              <div className="text-sm font-bold text-[#111111]">Room {room.roomNumber}</div>
              <div className="text-[11px] font-medium capitalize text-neutral-600">
                {room.roomType}
              </div>
              <span
                className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  room.status === 'occupied'
                    ? 'bg-[#111111] text-[#F5D061]'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {room.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
