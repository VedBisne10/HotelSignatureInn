import React, { useCallback, useEffect, useState } from 'react';
import { DoorClosed, UserPlus, Users } from 'lucide-react';
import { DepartmentBadge } from '../../components/common/StatusBadge';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ALL_DEPARTMENTS,
  ApiSuccessResponse,
  DepartmentCode,
  RoomRecord,
  StaffUser,
} from '../../types';

export const StaffAndRoomsTab: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'reception' | 'department_staff'>(
    'department_staff'
  );
  const [department, setDepartment] = useState<DepartmentCode>('housekeeping');

  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState(1);
  const [roomType, setRoomType] = useState<'standard' | 'deluxe' | 'suite' | 'executive'>(
    'deluxe'
  );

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
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add room'));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Staff Management */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleCreateStaff(e)}
          className="lg:col-span-5 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-3.5 h-fit"
        >
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <UserPlus className="h-4 w-4 text-champagne-600" />
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Add Staff Member (RBAC)
            </h3>
          </div>

          <input
            type="text"
            required
            placeholder="Full Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Staff Email *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Initial Password (min 8 chars) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as 'admin' | 'reception' | 'department_staff')
              }
              className="rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            >
              <option value="department_staff">Department Staff</option>
              <option value="reception">Reception</option>
              <option value="admin">Administrator</option>
            </select>

            {role === 'department_staff' && (
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                className="rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
              >
                {ALL_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-espresso-900 py-2.5 text-xs font-semibold text-white hover:bg-espresso-800 shadow-sm"
          >
            Create Staff Account
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-3">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <Users className="h-4 w-4 text-champagne-600" />
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Hotel Staff Directory ({staffList.length})
            </h3>
          </div>

          <div className="space-y-2.5">
            {staffList.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-stone-200/90 bg-ivory-50/70 p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-stone-900">{s.name}</span>
                    <span className="rounded bg-stone-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                      {s.role.replace('_', ' ')}
                    </span>
                    {s.department && <DepartmentBadge department={s.department} />}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">{s.email}</div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleStaffActive(s)}
                  className={`rounded-lg border px-3 py-1 text-[11px] font-semibold ${
                    s.isActive !== false
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {s.isActive !== false ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rooms Inventory */}
      <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3.5">
          <div className="flex items-center gap-2">
            <DoorClosed className="h-4 w-4 text-champagne-600" />
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Rooms & Suites Inventory ({rooms.length})
            </h3>
          </div>

          <form onSubmit={(e) => void handleCreateRoom(e)} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder="Room # (e.g. 204)"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              className="w-32 rounded-lg border border-stone-300 bg-ivory-50 px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={100}
              placeholder="Floor"
              value={floor}
              onChange={(e) => setFloor(Number(e.target.value))}
              className="w-20 rounded-lg border border-stone-300 bg-ivory-50 px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
            <select
              value={roomType}
              onChange={(e) =>
                setRoomType(e.target.value as 'standard' | 'deluxe' | 'suite' | 'executive')
              }
              className="rounded-lg border border-stone-300 bg-ivory-50 px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            >
              <option value="standard">Standard</option>
              <option value="deluxe">Deluxe</option>
              <option value="executive">Executive</option>
              <option value="suite">Suite</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-espresso-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-espresso-800 shadow-sm"
            >
              + Add Room
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {rooms.map((room) => (
            <div
              key={room._id}
              className="rounded-xl border border-stone-200 bg-ivory-50/80 p-3.5 text-center"
            >
              <div className="text-sm font-bold text-stone-900">Room {room.roomNumber}</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-stone-500 mt-0.5">
                {room.roomType}
              </div>
              <span
                className={`mt-2 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                  room.status === 'occupied'
                    ? 'bg-champagne-50 text-champagne-700 border-champagne-200'
                    : room.status === 'available'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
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
