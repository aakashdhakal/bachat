import NepaliDate from 'nepali-date-converter';

export const NEPALI_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra'
];

export const NEPALI_MONTHS_NP = [
  'बैशाख',
  'जेठ',
  'असार',
  'श्रावण',
  'भाद्र',
  'आश्विन',
  'कार्तिक',
  'मंसिर',
  'पौष',
  'माघ',
  'फाल्गुन',
  'चैत्र'
];

export const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

export const FULL_ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

export interface BsDateDetails {
  year: number;
  month: number; // 0-11
  day: number;
  monthName: string;
  monthNameNp: string;
  bsDateString: string; // YYYY-MM-DD
  formattedShort: string; // e.g. Shrawan 19
  formattedLong: string; // e.g. Shrawan 19, 2081
}

/**
 * Converts an AD date (Date instance or YYYY-MM-DD string) or existing BS string to BS details.
 */
export function adToBs(dateInput: Date | string): BsDateDetails {
  try {
    if (typeof dateInput === 'string') {
      const cleanStr = dateInput.trim();
      // Check if it's in YYYY-MM-DD or YYYY/MM/DD format
      const datePart = cleanStr.split('T')[0];
      const match = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (match) {
        const y = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        const d = parseInt(match[3], 10);

        // If the year is already in Bikram Sambat range (2070 - 2099)
        if (y >= 2070 && y <= 2099) {
          const monthIdx = Math.max(0, Math.min(11, m - 1));
          const monthName = NEPALI_MONTHS_EN[monthIdx] || `Month ${m}`;
          const monthNameNp = NEPALI_MONTHS_NP[monthIdx] || `महिना ${m}`;
          const padMonth = String(m).padStart(2, '0');
          const padDay = String(d).padStart(2, '0');
          return {
            year: y,
            month: monthIdx,
            day: d,
            monthName,
            monthNameNp,
            bsDateString: `${y}-${padMonth}-${padDay}`,
            formattedShort: `${monthName} ${d}`,
            formattedLong: `${monthName} ${d}, ${y}`
          };
        }

        // For AD date string YYYY-MM-DD, construct at noon to avoid timezone midnight shift
        const safeAdDate = new Date(y, m - 1, d, 12, 0, 0);
        const nepDate = new NepaliDate(safeAdDate);
        const year = nepDate.getYear();
        const month = nepDate.getMonth();
        const day = nepDate.getDate();

        const monthName = NEPALI_MONTHS_EN[month] || `Month ${month + 1}`;
        const monthNameNp = NEPALI_MONTHS_NP[month] || `महिना ${month + 1}`;
        const padMonth = String(month + 1).padStart(2, '0');
        const padDay = String(day).padStart(2, '0');

        return {
          year,
          month,
          day,
          monthName,
          monthNameNp,
          bsDateString: `${year}-${padMonth}-${padDay}`,
          formattedShort: `${monthName} ${day}`,
          formattedLong: `${monthName} ${day}, ${year}`
        };
      }
    }

    const adDate = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(adDate.getTime())) {
      throw new Error('Invalid AD Date');
    }

    const nepDate = new NepaliDate(adDate);
    const year = nepDate.getYear();
    const month = nepDate.getMonth(); // 0-11
    const day = nepDate.getDate();

    const monthName = NEPALI_MONTHS_EN[month] || `Month ${month + 1}`;
    const monthNameNp = NEPALI_MONTHS_NP[month] || `महिना ${month + 1}`;
    const padMonth = String(month + 1).padStart(2, '0');
    const padDay = String(day).padStart(2, '0');

    return {
      year,
      month,
      day,
      monthName,
      monthNameNp,
      bsDateString: `${year}-${padMonth}-${padDay}`,
      formattedShort: `${monthName} ${day}`,
      formattedLong: `${monthName} ${day}, ${year}`
    };
  } catch (err) {
    return {
      year: 2083,
      month: 4,
      day: 1,
      monthName: NEPALI_MONTHS_EN[4],
      monthNameNp: NEPALI_MONTHS_NP[4],
      bsDateString: '2083-05-01',
      formattedShort: 'Bhadra 1',
      formattedLong: 'Bhadra 1, 2083'
    };
  }
}

/**
 * Converts BS year, month (0-11), and day to an AD Date object.
 */
export function bsToAd(year: number, month: number, day: number): Date {
  try {
    const nepDate = new NepaliDate(year, month, day);
    return nepDate.toJsDate();
  } catch (err) {
    return new Date();
  }
}

/**
 * Formats any date for display based on active dateSystem ('BS' | 'AD').
 */
export function formatAppDate(
  dateInput: Date | string | null | undefined,
  dateSystem: 'BS' | 'AD' = 'BS',
  options: { format?: 'short' | 'long' | 'numeric' } = { format: 'long' }
): string {
  if (!dateInput) return '';

  const adDate = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(adDate.getTime())) return String(dateInput);

  if (dateSystem === 'BS') {
    const bs = adToBs(adDate);
    if (options.format === 'short') return bs.formattedShort;
    if (options.format === 'numeric') return bs.bsDateString;
    return bs.formattedLong;
  } else {
    // AD Gregorian format
    const year = adDate.getFullYear();
    const monthIndex = adDate.getMonth();
    const day = adDate.getDate();
    const monthName = ENGLISH_MONTHS[monthIndex];
    const padMonth = String(monthIndex + 1).padStart(2, '0');
    const padDay = String(day).padStart(2, '0');

    if (options.format === 'short') return `${monthName} ${day}`;
    if (options.format === 'numeric') return `${year}-${padMonth}-${padDay}`;
    return `${monthName} ${day}, ${year}`;
  }
}

/**
 * Returns current date details in BS format.
 */
export function getCurrentBsDate(): BsDateDetails {
  return adToBs(new Date());
}

/**
 * Returns month name based on 0-indexed month and dateSystem ('BS' | 'AD').
 */
export function getMonthName(monthIndex: number, dateSystem: 'BS' | 'AD' = 'BS', short = false): string {
  const safeMonth = Math.max(0, Math.min(11, monthIndex));
  if (dateSystem === 'BS') {
    return NEPALI_MONTHS_EN[safeMonth] || `Month ${safeMonth + 1}`;
  }
  return short ? ENGLISH_MONTHS[safeMonth] : FULL_ENGLISH_MONTHS[safeMonth];
}

/**
 * Returns full formatted label like "Baisakh 2082" or "August 2026".
 */
export function getMonthYearLabel(year: number, month: number, dateSystem: 'BS' | 'AD' = 'BS'): string {
  const mName = getMonthName(month, dateSystem);
  const suffix = dateSystem === 'BS' ? 'BS' : '';
  return `${mName} ${year} ${suffix}`.trim();
}

/**
 * Returns previous month and year.
 */
export function getPreviousMonthYear(year: number, month: number): { year: number; month: number } {
  if (month === 0) {
    return { year: year - 1, month: 11 };
  }
  return { year, month: month - 1 };
}

/**
 * Returns next month and year.
 */
export function getNextMonthYear(year: number, month: number): { year: number; month: number } {
  if (month === 11) {
    return { year: year + 1, month: 0 };
  }
  return { year, month: month + 1 };
}

