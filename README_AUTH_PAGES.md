# Sign Up and Login pages: reference design

Replaces the sign-in and sign-up pages with the layout from the two reference images. Sign-in, sign-up,
validation, role choice, error messages and redirects are unchanged.

## Install
Copy `src` into the project (replaces these five files):
- `src/components/auth/auth-shell.tsx`
- `src/components/auth/auth-form.tsx`
- `src/styles/auth-redesign.css`
- `src/app/admin/login/page.tsx`
- `src/app/admin/signup/page.tsx`

Then run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Add the two Barangay images (needed for the reference look)
- `public/images/barangay-seal.png`: the round Barangay Hall seal, transparent or white background, square.
- `public/images/auth-background.jpg`: the Barangay Hall building photo with green trees and sky.
Until these are added, the page shows the "BI" mark and a green gradient, so nothing breaks.
The seal and photo are inside your reference images and cannot be taken from them automatically:
export them from your original design file.

## Changes from the earlier version
- Sign Up no longer asks for a contact number, to match the reference. The field is optional on the
  account record, so existing sign-ups are not affected.
- Remember me is shown as in the reference. It is not connected to the sign-in session yet: the sign-in
  action does not read it, so it does not change how long you stay signed in. Tell me if you want it wired up.
- The Microsoft sign-in button stays out (not configured).

## Responsive
- Desktop: two columns (brand on the left, form card on the right).
- Tablet and phone: the brand panel stacks above the form; the card, buttons and footer sit in normal flow,
  so nothing overlaps or scrolls sideways.

## Tests actually run
- Build, type check and lint of these files pass; all 16 unit test files pass.
- Database: unchanged.

## Not tested (be honest)
- I have not viewed the pages in a browser. Please check both pages on desktop, tablet and phone. The
  decorative leaves and curved edges are approximated with CSS shapes, not copied from the artwork.
