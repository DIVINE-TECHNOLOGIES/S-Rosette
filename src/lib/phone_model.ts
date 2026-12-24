/** Phone models by company, for the "Add product" picker. Add a model by adding a line. */
const L = (brand: string, names: string[]) => names.map((n) => (brand ? `${brand} ${n}` : n));

export const PHONE_MODELS: { company: string; models: string[] }[] = [
  { company: "Apple", models: [
    "iPhone 17 Pro Max", "iPhone 17 Pro", "iPhone Air", "iPhone 17", "iPhone 16e",
    "iPhone 16 Pro Max", "iPhone 16 Pro", "iPhone 16 Plus", "iPhone 16",
    "iPhone 15 Pro Max", "iPhone 15 Pro", "iPhone 15 Plus", "iPhone 15",
    "iPhone 14 Pro Max", "iPhone 14 Pro", "iPhone 14 Plus", "iPhone 14",
    "iPhone 13 Pro Max", "iPhone 13 Pro", "iPhone 13", "iPhone 13 mini",
    "iPhone 12 Pro Max", "iPhone 12 Pro", "iPhone 12", "iPhone 12 mini",
    "iPhone 11 Pro Max", "iPhone 11 Pro", "iPhone 11", "iPhone SE (2022)",
  ] },
  { company: "Samsung", models: L("Samsung", [
    "Galaxy S25 Ultra", "Galaxy S25+", "Galaxy S25", "Galaxy S25 FE", "Galaxy S24 Ultra", "Galaxy S24+", "Galaxy S24", "Galaxy S24 FE",
    "Galaxy S23 Ultra", "Galaxy S23", "Galaxy S23 FE", "Galaxy Z Fold6", "Galaxy Z Flip6",
    "Galaxy A56", "Galaxy A55", "Galaxy A36", "Galaxy A35", "Galaxy A26", "Galaxy A16", "Galaxy A15",
    "Galaxy M55", "Galaxy M35", "Galaxy M15", "Galaxy F55",
  ]) },
  { company: "OnePlus", models: L("OnePlus", ["13", "13R", "12", "12R", "11", "Nord 5", "Nord 4", "Nord CE4", "Nord CE4 Lite", "10T"]) },
  { company: "Xiaomi / Redmi / Poco", models: [
    ...L("Xiaomi", ["15", "14"]),
    ...L("Redmi", ["Note 14 Pro+", "Note 14 Pro", "Note 14", "Note 13 Pro+", "Note 13 Pro", "Note 13", "14C", "13C"]),
    ...L("Poco", ["X7 Pro", "X7", "F7", "M7 Pro", "M6 Pro"]),
  ] },
  { company: "Vivo", models: L("Vivo", ["X200 Pro", "X200", "V50", "V40 Pro", "V40", "V30", "T4", "T3", "Y58", "Y28"]) },
  { company: "Oppo", models: L("Oppo", ["Reno 13 Pro", "Reno 13", "Reno 12 Pro", "Reno 12", "Reno 11", "F27", "F25 Pro", "A3 Pro", "A3"]) },
  { company: "Realme", models: L("Realme", ["GT 7 Pro", "14 Pro+", "14 Pro", "13 Pro+", "13 Pro", "13", "12 Pro", "Narzo 80 Pro", "Narzo 70 Pro", "C75"]) },
  { company: "Google Pixel", models: L("Google", ["Pixel 10 Pro XL", "Pixel 10 Pro", "Pixel 10", "Pixel 9 Pro XL", "Pixel 9 Pro", "Pixel 9", "Pixel 8 Pro", "Pixel 8", "Pixel 8a", "Pixel 7a", "Pixel 7"]) },
  { company: "Nothing / CMF", models: [
    ...L("Nothing", ["Phone (3)", "Phone (3a) Pro", "Phone (3a)", "Phone (2a)", "Phone (2)", "Phone (1)"]),
    ...L("CMF", ["Phone 2 Pro", "Phone 1"]),
  ] },
  { company: "Motorola", models: ["Motorola Edge 60 Pro", "Motorola Edge 50 Pro", "Motorola Edge 50 Fusion", "Motorola Moto G85", "Motorola Moto G84", "Motorola Moto G64", "Motorola Moto G45", "Motorola Razr 50"] },
  { company: "iQOO", models: L("iQOO", ["13", "12", "Neo 10R", "Neo 9 Pro", "Z10", "Z9", "Z9x"]) },
];

export const COMMON_COLOURS = ["Black", "White", "Ivory", "Cream", "Blush", "Pink", "Rose", "Lavender", "Sage", "Mint", "Sky", "Blue", "Yellow", "Butter", "Peach", "Brown", "Red", "Maroon"];