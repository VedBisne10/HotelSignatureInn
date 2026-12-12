/**
 * Converts 24-hour "HH:mm" strings (from `<input type="time">`) into readable
 * 12-hour "7:00 AM" / "10:30 PM" format while leaving already-formatted strings intact.
 */
export const formatDisplayTime = (raw: string): string => {
  const trimmed = (raw || '').trim();
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match24) {
    return trimmed;
  }

  const hours24 = Number(match24[1]);
  const minutes = match24[2];
  if (Number.isNaN(hours24) || hours24 < 0 || hours24 > 23) {
    return trimmed;
  }

  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
};

/**
 * Normalizes a stored time string ("07:00" or "7:00 AM") back into "HH:mm"
 * for pre-filling `<input type="time">` during Admin edits.
 */
export const toTimeInputValue = (raw: string): string => {
  const trimmed = (raw || '').trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const matchSingleHour = trimmed.match(/^(\d):(\d{2})$/);
  if (matchSingleHour) {
    return `0${matchSingleHour[1]}:${matchSingleHour[2]}`;
  }
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hr = Number(match12[1]);
    const min = match12[2];
    const period = match12[3].toUpperCase();
    if (period === 'PM' && hr < 12) hr += 12;
    if (period === 'AM' && hr === 12) hr = 0;
    return `${String(hr).padStart(2, '0')}:${min}`;
  }
  return '';
};
