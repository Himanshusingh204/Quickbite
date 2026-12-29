/** One source for the dashboard "How to use" tab and docs/USER_GUIDE.md (made with scripts/make-guide.mjs). */
export const GUIDE = [
  ["For guests: the website", [
    ["Home", "/", "Shows today's special, popular dishes, a cuisine explorer and how to visit.", "Today's special is the dish chosen in Site settings. Popular dishes are those marked popular under Dishes."],
    ["Menu", "/menu", "Search and filter by cuisine, diet, heat, price and saved dishes.", "Sold-out dishes are marked and cannot be ordered."],
    ["Dish page", "/menu", "Large photo, price, story, ingredients, allergens, pairings, save and share.", "Text comes from Dishes. Keep allergens correct."],
    ["Order from the table", "/order", "A guest scans the table's QR code, adds dishes, taps View cart and sends the order, then follows the food and gets a receipt. Without a code the page offers Order food or Book a table.", "Ordering to the kitchen needs a table code. Guests can call a waiter, ask for water or the bill, and cancel before cooking starts. Payment is at the counter."],
    ["Contact", "/contact", "One panel to book a table or send a message, with phone, directions and map.", "A request is not a booking until you phone and confirm it."],
    ["Print menu", "/print-menu", "A designed A4 menu with or without photos.", "Always matches the current dishes. Wait for the button to say Print."],
    ["Gallery, About, Help and policies", "/about", "Photos, your story, questions, allergens, group dining, privacy, cookies, terms, cancellations, accessibility and photo credits.", "Read the policy pages once and check they match how you work."],
  ]],
  ["For the shop: the dashboard at /admin", [
    ["Overview", "", "What needs doing now: shortcut buttons, kitchen counts, new requests and messages, then numbers and charts.", "Money figures are visible to the owner and manager."],
    ["Orders", "", "Live board: New, Cooking, Ready, To be paid. New order takes a counter, takeaway or table order. Print kitchen tickets and bills.", "Refreshes every 10 seconds. Turn on the sound so a new order is not missed. Mark paid as cash or UPI/card so reports are right."],
    ["Tables and QR", "", "Add tables, print or download their QR cards.", "Print once. A new code or a deleted table stops the old card working. Set SITE_URL before printing for the live site; on your own Wi-Fi the codes use this computer's address."],
    ["Table requests", "", "Requests sent from the website.", "Phone the guest, then mark it confirmed."],
    ["Messages", "", "Messages sent from the website.", "They are also emailed if email is set up."],
    ["Prep planner", "", "Shows how many plates you will likely sell tomorrow and what to buy.", "It uses the same weekday in past weeks, so it improves as you take orders. Add recipes to get the shopping list."],
    ["Coupons", "", "Create discount codes, pause or delete them.", "Give each offer an expiry date."],
    ["QR and printing", "", "Print the menu, a counter poster with a QR code, or go to the table cards.", "In the print window choose A4 and turn background graphics on."],
    ["Customers", "", "Everyone who has asked for a table or written, by phone number, with export.", ""],
    ["Dishes", "", "Add, edit or remove dishes and mark them sold out.", "Changes show on the website straight away. Sold-out marks clear at the next opening time."],
    ["Back office", "", "Stock, expenses, daily sales and reports with CSV export.", "Use Fill from paid orders to copy the day's takings into sales."],
    ["Site settings", "", "Restaurant name, tagline, hours, address, today's special, WhatsApp and review link, QR ordering on or off, weekly day off and holidays.", "An empty WhatsApp number hides that button."],
    ["Data and system", "", "Owner only: automatic daily backups, recent errors, export or import of all data, and CSV import from other software.", "Importing an export replaces the data. A safety copy is saved first. Also copy backups off the server."],
    ["Team", "", "Staff accounts. Owner does everything, manager runs the floor and menu, staff handle orders, requests and sold-out marks.", "Give each person their own login. Switch off accounts when someone leaves."],
    ["Activity and My account", "", "Who changed what, your password and a database backup.", "Download a backup every week and keep it off this computer."],
  ]],
  ["A normal day", [
    ["Opening", "", "Sign in, check stock, mark anything you cannot cook as sold out, open Orders and turn the sound on.", ""],
    ["Service", "", "New order, Start cooking, Mark ready, Mark served, then Paid cash or Paid UPI/card.", ""],
    ["Closing", "", "Check nothing is left to be paid, fill sales from paid orders, add expenses.", ""],
  ]],
];
