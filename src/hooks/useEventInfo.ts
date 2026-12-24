import { useQuery } from "@tanstack/react-query";
import { eventHighlightsApi } from "@/lib/api";

const DEFAULT_EVENT_DATE = "21 - 23 August 2027";
const DEFAULT_COUNTDOWN_DATE = "2027-08-21";

const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTHS_SHORT: Record<string, string> = {
  january: "Jan", jan: "Jan",
  february: "Feb", feb: "Feb",
  march: "Mar", mar: "Mar",
  april: "Apr", apr: "Apr",
  may: "May",
  june: "Jun", jun: "Jun",
  july: "Jul", jul: "Jul",
  august: "Aug", aug: "Aug",
  september: "Sep", sept: "Sep", sep: "Sep",
  october: "Oct", oct: "Oct",
  november: "Nov", nov: "Nov",
  december: "Dec", dec: "Dec",
};

const toOrdinal = (n: number) => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
};

export interface ParsedEventInfo {
  raw: any;
  eventDate: string;
  eventDateUpper: string;
  shortDate: string;
  shortDateUpper: string;
  ordinalDate: string;
  dateRange: string;
  monthYear: string;
  monthYearTitle: string;
  year: string;
  edition: string;
  day1Date: string;
  day2Date: string;
  day3Date: string;
  countdownIso: string;
  venueName: string;
  venueAddress: string;
  eventDay: string;
}

export function parseEventDateInfo(data?: any): ParsedEventInfo {
  const eventDate = (data?.eventDate || DEFAULT_EVENT_DATE).trim();
  const countdownRaw = (data?.countdownDate || DEFAULT_COUNTDOWN_DATE).trim();

  // Match patterns like "21 - 23 August 2027", "21–23 Aug 2027", "21st – 23rd August 2027"
  const rangeMatch = eventDate.match(
    /(\d{1,2})(?:st|nd|rd|th)?\s*(?:[–\-—]|to)\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/i
  );

  let startDay = 21;
  let endDay = 23;
  let monthWord = "August";
  let year = "2026";

  if (rangeMatch) {
    startDay = parseInt(rangeMatch[1], 10);
    endDay = parseInt(rangeMatch[2], 10);
    monthWord = rangeMatch[3];
    year = rangeMatch[4];
  } else {
    const cd = new Date(countdownRaw);
    if (!Number.isNaN(cd.getTime())) {
      startDay = cd.getDate();
      endDay = startDay + 2;
      monthWord = MONTHS_FULL[cd.getMonth()] || "August";
      year = String(cd.getFullYear());
    }
  }

  const monthTitle =
    monthWord.charAt(0).toUpperCase() + monthWord.slice(1).toLowerCase();
  const monthShort = MONTHS_SHORT[monthWord.toLowerCase()] || monthTitle.slice(0, 3);
  const monthUpper = monthTitle.toUpperCase();

  const dateRange = `${startDay} – ${endDay}`;
  const monthYear = `${monthUpper} ${year}`;
  const monthYearTitle = `${monthTitle} ${year}`;

  const monthIdx = MONTHS_FULL.findIndex(
    (m) => m.toLowerCase() === monthWord.toLowerCase() || m.slice(0, 3).toLowerCase() === monthWord.slice(0, 3).toLowerCase()
  );
  const monthNum = monthIdx >= 0 ? String(monthIdx + 1).padStart(2, "0") : "08";
  const derivedIso = `${year}-${monthNum}-${String(startDay).padStart(2, "0")}T00:00:00`;

  const yearNum = parseInt(year, 10);
  const derivedEditionNum = Number.isFinite(yearNum) ? Math.max(1, 9 + (yearNum - 2026)) : 9;
  const edition = (data?.edition && String(data.edition).trim()) || toOrdinal(derivedEditionNum);

  let countdownIso = derivedIso;
  if (data?.countdownDate) {
    const raw = String(data.countdownDate).trim();
    countdownIso = raw.includes("T") ? raw : `${raw}T00:00:00`;
  }

  return {
    raw: data || null,
    eventDate,
    eventDateUpper: eventDate.toUpperCase(),
    shortDate: `${startDay} – ${endDay} ${monthShort} ${year}`,
    shortDateUpper: `${startDay}-${endDay} ${monthShort.toUpperCase()} ${year}`,
    ordinalDate: `${toOrdinal(startDay)} – ${toOrdinal(endDay)} ${monthTitle} ${year}`,
    dateRange,
    monthYear,
    monthYearTitle,
    year,
    edition,
    day1Date: `${startDay} ${monthUpper} ${year}`,
    day2Date: `${Math.min(startDay + 1, endDay)} ${monthUpper} ${year}`,
    day3Date: `${endDay} ${monthUpper} ${year}`,
    countdownIso,
    venueName: data?.venueName || "Pragati Maidan",
    venueAddress: data?.venueAddress || "New Delhi, India",
    eventDay: data?.eventDay || "Friday - Sunday",
  };
}

export function useEventInfo(): ParsedEventInfo {
  const { data } = useQuery({
    queryKey: ["event-highlights"],
    queryFn: () => eventHighlightsApi.get(),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: 1,
  });

  return parseEventDateInfo(data);
}
