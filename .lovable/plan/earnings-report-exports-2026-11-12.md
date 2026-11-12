# Earnings report exports

Add CSV and PDF export actions to the existing admin earnings report.

## What changes
- Add clear CSV and PDF controls to the earnings report page.
- Export the report’s existing monthly earnings, summary figures, and recent transactions to CSV.
- Provide a print-friendly report view for PDF saving through the browser’s print dialog.
- Keep the existing report data and layout intact; do not introduce new payment calculations or backend changes.

## Technical details
- Use the project’s existing button and icon components, and generate CSV in the browser.
- Use a print stylesheet and `window.print()` for PDF, so the browser handles “Save as PDF.”
- Verify the TypeScript/build diagnostics and exercise the export actions in the preview.
