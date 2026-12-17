// Test-Hilfe: „jetzt“ = 05.10.2026 12:00 (Testdaten sind datumsabhängig)
const RealDate = Date, FIX = new RealDate(2026, 9, 5, 12, 0, 0).getTime();
class FixDate extends RealDate { constructor(...a) { if (!a.length) super(FIX); else super(...a); } static now() { return FIX; } }
global.Date = FixDate;
