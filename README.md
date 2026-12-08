# QRDER

QRDER is a Computer Engineering prototype for ordering from a restaurant table. A customer scans the table’s QR code, chooses a meal and service option, and tracks the order on their phone. When the kitchen marks the meal as ready, the phone acts as a digital buzzer.

![QRDER mobile menu, cart, and pickup alert](docs/mobile-demo.png)

## How the demo works

1. Scan a table QR code or open the sample menu.
2. Choose table service, counter pickup, or takeout. Add items and complete the demo checkout.
3. In the kitchen dashboard, accept the order, start preparing it, and mark it ready.
4. The customer sees pickup or table-service instructions. With alerts enabled and the page open, QRDER can play a sound and vibrate on supported devices.

The checkout simulates cash at the counter, GCash, and Maya. No payment is collected.

## Run locally

Use Node.js 24 and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open [the Table 05 menu](http://localhost:3000/r/demo-cafe/t/table-05) once. QRDER creates a SQLite database and seeds the demo menu on first use.

To test the kitchen, run this in a second terminal and replace the example password with one of your choice:

```sh
npm run setup-staff -- --username manager --password "your-demo-password" --name "Demo Manager" --role manager
```

Sign in to [the kitchen dashboard](http://localhost:3000/kitchen/login). For a phone on the same Wi-Fi, use `npm run start-demo` in place of `npm run dev` and scan the QR code it prints.

## Stack and checks

- Next.js, React, TypeScript, and Tailwind CSS
- SQLite via `better-sqlite3`
- `npm test` runs the existing 79 tests for QR lookup, cart logic, order tracking, kitchen transitions, and demo payments.
- `npm run lint` checks the code. `npm run build` builds the app for production.

[Food photography credits](docs/IMAGE-LICENSES.md)
