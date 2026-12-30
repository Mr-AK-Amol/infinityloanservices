# Infinity Loan Services — React Migration

This project uses the same core frontend technology stack as the supplied Fortune Loan Services project: React 19, TypeScript, Vite 6, React Router 7, Tailwind CSS 3 and Framer Motion. Infinity's own branding, page content, CSS, assets, API endpoints and Google Apps Script files are retained.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Deployment notes

- Deploy the project root to Vercel.
- Preserve all required environment variables for the existing `/api` endpoints.
- Google Apps Script deployment URLs and permissions remain configured in the Apps Script source; verify them in the live deployment.
- Test form submission, promo validation, WhatsApp notification, pincode lookup, appointment booking and document upload after deployment.

The existing page markup and business workflows have been retained within a React Router shell; this migration does not claim that every legacy DOM interaction has been rewritten as a native React component.


Application plans: Free (₹0), Professional (₹2,999), Premium (₹5,999), and Elite (₹14,999). Elite is wired into the selector, client-side fee display, promo validation, server-side pricing, and submission payload.

## Application plans

The application selector includes all four approved tiers: Free Application (₹0), Professional Application (₹2,999), Premium Application (₹5,999), and Elite Application (₹14,999). The Elite plan is wired into plan selection, fee display, promo-code validation, payment calculation, appointment eligibility, and the email submission payload.
