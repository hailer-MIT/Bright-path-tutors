/**
 * Time display helpers.
 *
 * Class instants are stored as UTC (`timestamptz`) and always rendered in the business
 * scheduling zone with the offset written out, so no reader has to guess what "16:00" means.
 * Formatting lives here only: do not hand-append offsets anywhere else.
 */
export const SCHEDULING_ZONE = "Africa/Addis_Ababa";
export const SCHEDULING_ZONE_NAME = "Addis Ababa time";

/** Short offset such as "GMT+3" (Intl reports "UTC+3"; we show GMT). */
export function offsetLabel(zone: string = SCHEDULING_ZONE, at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(at);
    const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "";
    return name.replace(/^UTC/, "GMT");
  } catch {
    return "";
  }
}

/**
 * "GMT+3 (Addis Ababa time)" for the scheduling zone; other zones get an explicit GMT±X label
 * with the zone name, so DST changes stay correct instead of mislabeled.
 */
export function zoneLabel(zone: string = SCHEDULING_ZONE, at: Date = new Date()): string {
  const offset = offsetLabel(zone, at);
  const name = zone === SCHEDULING_ZONE ? SCHEDULING_ZONE_NAME : zone.replace(/_/g, " ");
  return offset ? `${offset} (${name})` : name;
}

type FormatOptions = {
  locale?: string;
  zone?: string;
  dateStyle?: "full" | "long" | "medium" | "short";
  timeStyle?: "full" | "long" | "medium" | "short";
  /** Set false when the surrounding text already states the zone. */
  withZone?: boolean;
};

/** Formats a class instant in the scheduling zone, e.g. "12 Oct 2026, 16:00 (GMT+3)". */
export function formatClassTime(value: string | number | Date, options: FormatOptions = {}): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const zone = options.zone ?? SCHEDULING_ZONE;
  const text = new Intl.DateTimeFormat(options.locale, {
    dateStyle: options.dateStyle ?? "medium",
    timeStyle: options.timeStyle ?? "short",
    timeZone: zone,
  }).format(date);
  if (options.withZone === false) return text;
  return `${text} (${offsetLabel(zone, date)})`;
}

/** Date-only rendering for lists that already show the time elsewhere. */
export function formatClassDate(value: string | number | Date, locale?: string, zone: string = SCHEDULING_ZONE): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: zone }).format(date);
}
