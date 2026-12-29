/** Field rules shown before sending. They mirror the server, which checks everything again. */
export const PHONE_PATTERN = "\\+?[0-9 \\(\\)\\-]{7,20}";
// an Indian mobile: ten digits starting 6 to 9, spaces and +91 or 0 allowed
export const MOBILE_PATTERN = "(\\+91|0)?[ \\-]?[6-9]([ \\-]?[0-9]){9}";
