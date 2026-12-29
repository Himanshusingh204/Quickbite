/**
 * Hindi for the guest screens. The English text is the key; anything without a Hindi line stays English.
 * Dish names, descriptions and policy pages are written by the restaurant and are not translated.
 */
import { useSyncExternalStore } from "react";

const HI = {
  // cart and directions
  "View cart": "कार्ट देखें", "Your cart": "आपका कार्ट", "Add to cart": "कार्ट में जोड़ें", "Empty the cart": "कार्ट खाली करें",
  "Continue to send order": "ऑर्डर भेजने के लिए आगे बढ़ें", "Continue to table request": "टेबल अनुरोध के लिए आगे बढ़ें",
  "Next: add your mobile number and send the order to the kitchen.": "आगे: मोबाइल नंबर भरें और ऑर्डर रसोई को भेजें।",
  "Nothing is ordered yet. Next: send these with a table request and we will call you to confirm.": "अभी कुछ ऑर्डर नहीं हुआ है। आगे: इन्हें टेबल अनुरोध के साथ भेजें, हम पुष्टि के लिए फ़ोन करेंगे।",
  "Tap Add on the dishes you want": "मनचाहे व्यंजन पर जोड़ें दबाएँ", "Tap View cart and send your order": "कार्ट देखें दबाकर ऑर्डर भेजें", "Follow your food here and pay when done": "खाने की स्थिति यहीं देखें और बाद में भुगतान करें",
  "Pick dishes if you like": "चाहें तो व्यंजन चुनें", "Fill in your table request below": "नीचे टेबल अनुरोध भरें", "We call you to confirm": "हम पुष्टि के लिए फ़ोन करेंगे",
  "Tap Add on a dish, then View cart at the bottom of the screen.": "किसी व्यंजन पर जोड़ें दबाएँ, फिर नीचे कार्ट देखें।", "Go to order page": "ऑर्डर पेज पर जाएँ", "Order food": "खाना ऑर्डर करें",
  "Book a table now": "अभी टेबल बुक करें", "Choose dishes first": "पहले व्यंजन चुनें",
  "Fill in your name, phone number and time, then press Send. Dishes are optional.": "नाम, फ़ोन नंबर और समय भरें, फिर भेजें दबाएँ। व्यंजन चुनना ज़रूरी नहीं।",
  "Tap Add to cart on the dishes you like": "पसंद के व्यंजन पर कार्ट में जोड़ें दबाएँ", "Tap View cart at the bottom": "नीचे कार्ट देखें दबाएँ", "Send it from your table or with a booking": "टेबल से या बुकिंग के साथ भेजें",
  "Fill in your name, phone and time": "नाम, फ़ोन और समय भरें", "Press Request table": "टेबल का अनुरोध भेजें दबाएँ",
  "What would you like to do?": "आप क्या करना चाहेंगे?", "Sitting with us? Scan the card on your table to order straight away.": "हमारे यहाँ बैठे हैं? सीधे ऑर्डर के लिए टेबल का कार्ड स्कैन करें।",
  "Pick dishes, then tell us when you are coming or collecting.": "व्यंजन चुनें, फिर बताएँ कब आएँगे या ले जाएँगे।", "Choose a date, time and number of guests.": "तारीख, समय और मेहमानों की संख्या चुनें।",
  "Add your name and time, then send": "नाम और समय भरकर भेजें", "Back": "वापस", "Send your order": "अपना ऑर्डर भेजें", "Estimated total": "अनुमानित कुल", "Change dishes": "व्यंजन बदलें",
  "Fill in your details, then press the button. We phone you to confirm.": "अपनी जानकारी भरें और बटन दबाएँ। हम पुष्टि के लिए फ़ोन करेंगे।", "Send order request": "ऑर्डर अनुरोध भेजें",
  "Request sent": "अनुरोध भेज दिया गया", "Keep your phone nearby. Your table is booked once we call you.": "फ़ोन पास रखें। हमारे फ़ोन के बाद ही टेबल पक्की होगी।", "Back to home": "मुख्य पेज पर जाएँ",
  "Enter a 10-digit mobile number": "10 अंकों का मोबाइल नंबर भरें", "10 digits, for example 98765 43210": "10 अंक, जैसे 98765 43210", "The name we ask for when we call": "फ़ोन पर हम यही नाम पूछेंगे",
  "Use digits, for example 98765 43210": "अंक लिखें, जैसे 98765 43210", "Choose dishes": "व्यंजन चुनें", "Your details": "आपकी जानकारी", "We call you": "हम फ़ोन करेंगे",
  "₹{price} each": "₹{price} प्रति", "Add more dishes": "और व्यंजन जोड़ें",
  // ordering screen
  "Order from your phone. Pay when you finish.": "फ़ोन से ऑर्डर करें। खाने के बाद भुगतान करें।", "Call staff": "स्टाफ़ बुलाएँ", "Search a dish": "व्यंजन खोजें", "Veg only": "सिर्फ़ शाकाहारी",
  "No dish matches that.": "ऐसा कोई व्यंजन नहीं मिला।", "Show everything": "सब दिखाएँ", "View order": "ऑर्डर देखें", "Your order": "आपका ऑर्डर", "Keep choosing": "और चुनें",
  // table order progress and receipt
  "Add items": "आइटम जोड़ें", "Add more items": "और आइटम जोड़ें", "Your order and bill": "आपका ऑर्डर और बिल", "Round {n}": "बारी {n}",
  "The kitchen has your order": "रसोई को आपका ऑर्डर मिल गया है", "Your food is being cooked": "आपका खाना बन रहा है", "Your food is ready": "आपका खाना तैयार है", "Enjoy your meal": "भोजन का आनंद लें",
  "Paid. Thank you for eating with us": "भुगतान हो गया। भोजन के लिए धन्यवाद", Receipt: "रसीद", "Your bill so far": "अब तक का बिल", Total: "कुल", "To pay": "देय राशि",
  "Print or save receipt": "रसीद छापें या सहेजें", "Start a new order": "नया ऑर्डर शुरू करें",
  "Pay at the counter when you finish. Your receipt appears here once paid.": "खाने के बाद काउंटर पर भुगतान करें। भुगतान के बाद रसीद यहाँ दिखेगी।",
  // navigation
  Home: "होम", Menu: "मेन्यू", About: "हमारे बारे में", Gallery: "तस्वीरें", Contact: "संपर्क", Book: "बुकिंग", Order: "ऑर्डर", More: "और",
  "Book a table": "टेबल बुक करें", "Order by QR": "QR से ऑर्डर", "Group dining": "समूह भोजन", "Allergen guide": "एलर्जी जानकारी", "Printable menu": "छापने योग्य मेन्यू", Questions: "प्रश्न",
  "Popular dishes": "लोकप्रिय व्यंजन", "Under ₹200": "₹200 से कम", "Sweets and drinks": "मिठाइयाँ और पेय", "Visit us": "हमसे मिलें",
  "Skip to content": "सीधे सामग्री पर जाएँ",
  // cuisines and dishes
  Everything: "सब कुछ", "Snacks and tandoor": "स्नैक्स और तंदूर", "Main course": "मुख्य भोजन", "South Indian": "दक्षिण भारतीय", "Indo-Chinese": "इंडो-चाइनीज़", "Fast food": "फ़ास्ट फ़ूड", Sweets: "मिठाइयाँ", Drinks: "पेय",
  "Add to order": "ऑर्डर में जोड़ें", Add: "जोड़ें", "Sold out": "खत्म", "Sold out today": "आज खत्म", Popular: "लोकप्रिय",
  // opening badge
  "Closed today": "आज बंद है", "Open now · closes {time}": "अभी खुला · {time} पर बंद", "Closed · opens {time}": "बंद · {time} पर खुलेगा",
  // menu page
  "The menu": "मेन्यू", "Prices are in rupees. A green square marks vegetarian food.": "दाम रुपये में हैं। हरा चौकोर निशान शाकाहारी भोजन का है।", "Print the menu": "मेन्यू छापें",
  "Search a dish or ingredient": "व्यंजन या सामग्री खोजें", "By cuisine": "श्रेणी अनुसार", "Price: low to high": "दाम: कम से ज़्यादा", "Price: high to low": "दाम: ज़्यादा से कम", "Name: A to Z": "नाम के क्रम में",
  Filters: "फ़िल्टर", Diet: "आहार", Any: "कोई भी", Vegetarian: "शाकाहारी", "Non-vegetarian": "मांसाहारी", Heat: "तीखापन", Mild: "हल्का", Spicy: "तीखा", "Show only": "केवल दिखाएँ", "Available today": "आज उपलब्ध", "Clear all": "सब हटाएँ", "Clear all filters": "सभी फ़िल्टर हटाएँ", "No dishes match": "कोई व्यंजन नहीं मिला", "{n} dish": "{n} व्यंजन", "{n} dishes": "{n} व्यंजन", "Open page": "पूरा पेज",
  // table ordering
  "Order from your table": "अपनी टेबल से ऑर्डर करें", "Point your phone camera at the QR code on your table. It opens the menu for that table.": "अपनी टेबल के QR कोड पर फ़ोन का कैमरा लगाएँ। उस टेबल का मेन्यू खुल जाएगा।", "Browse the menu": "मेन्यू देखें",
  "Table {name}": "टेबल {name}", "Loading your table…": "आपकी टेबल खुल रही है…", "Pick your dishes and send them to the kitchen. Pay at the counter when you finish.": "व्यंजन चुनें और रसोई को भेजें। खाने के बाद काउंटर पर भुगतान करें।",
  "Send order": "ऑर्डर भेजें", "Your mobile number": "आपका मोबाइल नंबर", "Staff may call to confirm": "पुष्टि के लिए स्टाफ़ फ़ोन कर सकता है", "Sending…": "भेजा जा रहा है…", "Note for the kitchen": "रसोई के लिए संदेश", "Less spicy, no onion": "कम तीखा, बिना प्याज़", "{n} items, ₹{total}": "{n} चीज़ें, ₹{total}", "1 item, ₹{total}": "1 चीज़, ₹{total}",
  "Call a waiter": "वेटर बुलाएँ", "Bring water": "पानी लाएँ", "Bring the bill": "बिल लाएँ", "{what}: our staff have been told.": "{what}: हमारे स्टाफ़ को बता दिया गया है।",
  "You are offline. Your picks are kept; send them when the connection is back.": "इंटरनेट बंद है। आपका चुनाव सुरक्षित है; कनेक्शन आने पर भेजें।", "Now sold out and left out of your order: {names}.": "अब खत्म, आपके ऑर्डर से हटाया गया: {names}।",
  "Your orders together:": "आपके सभी ऑर्डर:", "before any discount or tax": "छूट या कर से पहले",
  "Sent to the kitchen": "रसोई को भेजा गया", "Being cooked": "पक रहा है", Ready: "तैयार", Served: "परोसा गया", Paid: "भुगतान हो गया",
  "Order {id}, ₹{total}": "ऑर्डर {id}, ₹{total}", "This order was cancelled.": "यह ऑर्डर रद्द हो गया।", "Please ask our staff.": "कृपया हमारे स्टाफ़ से पूछें।", "Cancel order": "ऑर्डर रद्द करें", "Cancel this order?": "यह ऑर्डर रद्द करें?",
  "Pay ₹{total} now": "अभी ₹{total} चुकाएँ", "Opening payment…": "भुगतान खुल रहा है…", "Paid online. Thank you.": "ऑनलाइन भुगतान हो गया। धन्यवाद।",
  "Rate your meal": "भोजन को रेटिंग दें", "Tell us about it (shown on our website)": "अपना अनुभव लिखें (वेबसाइट पर दिखेगा)", "Send review": "समीक्षा भेजें", "Thank you for rating your meal.": "रेटिंग के लिए धन्यवाद।",
  // contact
  "Contact us": "हमसे संपर्क करें", "Book a table, find your way here or ask us anything.": "टेबल बुक करें, रास्ता जानें या कुछ भी पूछें।", "Send a message": "संदेश भेजें", "Request table": "टेबल का अनुरोध भेजें",
  "This is a request. Your table is booked once we phone you.": "यह एक अनुरोध है। हमारे फ़ोन करने पर टेबल पक्की होगी।", "Your name": "आपका नाम", "Phone number": "फ़ोन नंबर", "Email (optional, we send a confirmation)": "ईमेल (वैकल्पिक, पुष्टि भेजेंगे)", Date: "तारीख़", Time: "समय", Guests: "मेहमान", "Note (optional)": "टिप्पणी (वैकल्पिक)", Message: "संदेश", "Send message": "संदेश भेजें", Today: "आज", Tomorrow: "कल",
  "Get directions": "रास्ता देखें", "Call us": "फ़ोन करें", "WhatsApp us": "व्हाट्सऐप करें", "Before you come": "आने से पहले",
  // home, footer & 404
  "Page not found": "पेज नहीं मिला",
  "This plate left the kitchen. Try searching our menu or jump back to a popular spot below.": "यह पेज अब यहाँ नहीं है। हमारा मेन्यू खोजें या नीचे दिए गए लिंक पर जाएँ।",
  "Search": "खोजें",
  "See the menu": "मेन्यू देखें",
  "Today's special": "आज का विशेष",
  "Explore the menu": "मेन्यू देखें और चुनें",
  "Find what you feel like": "अपनी पसंद खोजें",
  "From people who ate here": "मेहमानों की राय",
  "Hungry? Keep a table for tonight.": "भूख लगी है? आज रात की टेबल बुक करें।",
  "Eat": "खाना",
  "Cuisines": "व्यंजन प्रकार",
  "Help": "मदद",
  "Visit": "पता",
  "About us": "हमारे बारे में",
  "Complaints": "शिकायतें",
  "All pages": "सभी पेज",
  "Privacy": "गोपनीयता",
  "Cookies": "कुकीज़",
  "Terms of use": "उपयोग की शर्तें",
  "Refunds": "रिफ़ंड",
  "Cancellations": "रद्दीकरण",
  "Food and allergies": "भोजन और एलर्जी",
  "Disclaimer": "अस्वीकरण",
  "Accessibility": "सुगम्यता",
  "Photo credits": "फ़ोटो श्रेय",
  "Staff login": "स्टाफ़ लॉगिन",
  "Your saved dishes": "आपके सहेजे हुए व्यंजन",
  "Easy on the wallet": "बजट के अनुकूल",
  "Cold sips and desserts": "ठंडे पेय और मिठाइयाँ",
  "Hours, map and how to pay": "समय, नक़्शा और भुगतान",
  "What guests ask for most": "सबसे ज़्यादा पसंद किए जाने वाले व्यंजन",
  "Show map": "नक़्शा देखें",
  "Map loads only when clicked to protect your privacy.": "आपकी गोपनीयता के लिए नक़्शा क्लिक करने पर ही लोड होता है।",
};

const listeners = new Set();
let lang = "en";
try { lang = localStorage.getItem("lang") === "hi" ? "hi" : "en"; } catch { /* storage blocked */ }
if (typeof document !== "undefined") document.documentElement.lang = lang;

export function setLang(next) {
  lang = next;
  try { localStorage.setItem("lang", next); } catch { /* ignore */ }
  document.documentElement.lang = next;
  listeners.forEach(fn => fn());
}
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const useLang = () => useSyncExternalStore(subscribe, () => lang, () => "en");

/** t("Table {name}", { name: 4 }) */
export function t(text, values) {
  const out = (lang === "hi" && HI[text]) || text;
  return values ? out.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m) : out;
}
