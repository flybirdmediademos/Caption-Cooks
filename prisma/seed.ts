import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function imgOrFallback(filename: string, fallback = "/images/dishes/chicken-dum-biryani.jpg"): string {
  const p = path.resolve(process.cwd(), "public/images/dishes", filename);
  if (fs.existsSync(p)) return `/images/dishes/${filename}`;
  return fallback;
}

function heroOrFallback(filename: string, fallback = "/images/hero-biryani.jpg"): string {
  const p = path.resolve(process.cwd(), "public/images", filename);
  if (fs.existsSync(p)) return `/images/${filename}`;
  return fallback;
}

const CATEGORIES = [
  { name: "Biryani", slug: "biryani", description: "Slow-cooked aromatic dum biryanis sealed with saffron & whole spices.", image: "chicken-dum-biryani.jpg", featured: true },
  { name: "Starters", slug: "starters", description: "Crisp Telangana & South Indian fiery appetizers tossed fresh.", image: "chicken-65.jpg", featured: true },
  { name: "Chinese", slug: "chinese", description: "Wok-tossed Indo-Chinese favourites with bold garlic-chili glaze.", image: "chilli-chicken.jpg", featured: true },
  { name: "Tandoori", slug: "tandoori", description: "Charcoal-smoked kebabs & tikkas marinated overnight in yogurt & spices.", image: "tandoori-chicken.jpg", featured: true },
  { name: "Indian Curries", slug: "indian-curries", description: "Velvety makhani gravies, kadai masalas, and slow-simmered curries.", image: "butter-chicken.jpg", featured: true },
  { name: "Fried Rice", slug: "fried-rice", description: "Smoky high-flame wok fried rice loaded with crisp aromatics.", image: "chicken-fried-rice.jpg", featured: false },
  { name: "Noodles", slug: "noodles", description: "Street-style Hakka & fiery Schezwan noodles tossed to perfection.", image: "veg-hakka-noodles.jpg", featured: false },
  { name: "Breads", slug: "breads", description: "Blistered clay-oven naans and rotis brushed with pure ghee & garlic.", image: "garlic-naan.jpg", featured: false },
  { name: "Veg Specials", slug: "veg-specials", description: "Handcrafted vegetarian delicacies bursting with rich flavours.", image: "paneer-butter-masala.jpg", featured: true },
  { name: "Non-Veg Specials", slug: "non-veg-specials", description: "Signature Warangal & Telangana homestyle spicy meat curries.", image: "natukodi-pulusu.jpg", featured: false },
  { name: "Family Combos", slug: "family-combos", description: "Generous feast packs curated for families & weekend gatherings.", image: "family-biryani-combo.jpg", featured: true },
  { name: "Desserts", slug: "desserts", description: "Traditional royal Hyderabadi sweets & warm indulgent classics.", image: "gulab-jamun.jpg", featured: false },
  { name: "Beverages", slug: "beverages", description: "Chilled coolers, creamy lassis, masala chai & refreshing sodas.", image: "mango-lassi.jpg", featured: false },
];

type SeedDish = {
  name: string;
  slug: string;
  categorySlug: string;
  subcategory?: string;
  isVeg: boolean;
  regularPrice: number;
  discountedPrice?: number;
  description: string;
  image: string;
  fallback?: string;
  prepTime?: number;
  bestseller?: boolean;
  chefSpecial?: boolean;
  trending?: boolean;
  featured?: boolean;
  spiceLevels?: string[];
  variations?: { name: string; price: number; discountedPrice?: number; servingInfo: string; isDefault?: boolean }[];
  addons?: string[];
  stockCount?: number | null;
  rating?: number;
};

const DISHES: SeedDish[] = [
  // BIRYANI (6)
  {
    name: "Hyderabadi Chicken Dum Biryani",
    slug: "hyderabadi-chicken-dum-biryani",
    categorySlug: "biryani",
    subcategory: "Dum Biryani",
    isVeg: false,
    regularPrice: 319,
    discountedPrice: 279,
    description: "Long-grain aged basmati rice layered with succulent marinated chicken, saffron milk, fried onions, and fresh mint slow-cooked on dum. Served with raita & mirchi ka salan.",
    image: "chicken-dum-biryani.jpg",
    prepTime: 22,
    bestseller: true,
    chefSpecial: true,
    trending: true,
    featured: true,
    rating: 4.9,
    variations: [
      { name: "Single", price: 229, discountedPrice: 199, servingInfo: "Serves 1" },
      { name: "Half", price: 319, discountedPrice: 279, servingInfo: "Serves 1–2", isDefault: true },
      { name: "Full", price: 549, discountedPrice: 489, servingInfo: "Serves 2–3" },
      { name: "Family Pack", price: 949, discountedPrice: 849, servingInfo: "Serves 4–5" },
    ],
    addons: ["Extra Raita", "Double Salan", "Boiled Egg", "Extra Chicken Piece"],
  },
  {
    name: "Mutton Dum Biryani",
    slug: "mutton-dum-biryani",
    categorySlug: "biryani",
    subcategory: "Dum Biryani",
    isVeg: false,
    regularPrice: 429,
    discountedPrice: 389,
    description: "Tender bone-in goat pieces slow-braised in aromatic garam masala, ghee, and saffron basmati rice sealed inside a traditional handi.",
    image: "mutton-dum-biryani.jpg",
    prepTime: 28,
    bestseller: true,
    chefSpecial: true,
    featured: true,
    rating: 4.8,
    variations: [
      { name: "Single", price: 319, discountedPrice: 289, servingInfo: "Serves 1" },
      { name: "Half", price: 429, discountedPrice: 389, servingInfo: "Serves 1–2", isDefault: true },
      { name: "Full", price: 749, discountedPrice: 679, servingInfo: "Serves 2–3" },
      { name: "Family Pack", price: 1299, discountedPrice: 1149, servingInfo: "Serves 4–5" },
    ],
    addons: ["Extra Raita", "Double Salan", "Boiled Egg"],
  },
  {
    name: "Chicken Fry Piece Biryani",
    slug: "chicken-fry-piece-biryani",
    categorySlug: "biryani",
    subcategory: "Andhra Style",
    isVeg: false,
    regularPrice: 349,
    discountedPrice: 309,
    description: "Fragrant spiced biryani rice topped generously with fiery Telangana-style roasted chicken fry pieces and crisp curry leaves.",
    image: "chicken-fry-piece-biryani.jpg",
    fallback: "/images/dishes/chicken-dum-biryani.jpg",
    prepTime: 24,
    bestseller: true,
    trending: true,
    rating: 4.8,
    variations: [
      { name: "Single", price: 249, discountedPrice: 219, servingInfo: "Serves 1" },
      { name: "Full", price: 349, discountedPrice: 309, servingInfo: "Serves 1–2", isDefault: true },
      { name: "Family Pack", price: 999, discountedPrice: 899, servingInfo: "Serves 4" },
    ],
    addons: ["Extra Raita", "Double Salan", "Extra Chicken Piece"],
  },
  {
    name: "Paneer Tikka Biryani",
    slug: "paneer-tikka-biryani",
    categorySlug: "biryani",
    subcategory: "Veg Biryani",
    isVeg: true,
    regularPrice: 289,
    discountedPrice: 249,
    description: "Smoky char-grilled cottage cheese cubes nestled into saffron-scented dum biryani with cashews, green peas, and crispy birista.",
    image: "paneer-biryani.jpg",
    prepTime: 20,
    bestseller: true,
    featured: true,
    rating: 4.7,
    variations: [
      { name: "Single", price: 219, discountedPrice: 189, servingInfo: "Serves 1" },
      { name: "Full", price: 289, discountedPrice: 249, servingInfo: "Serves 1–2", isDefault: true },
      { name: "Family Pack", price: 799, discountedPrice: 699, servingInfo: "Serves 4" },
    ],
    addons: ["Extra Raita", "Double Salan"],
  },
  {
    name: "Special Egg Dum Biryani",
    slug: "special-egg-dum-biryani",
    categorySlug: "biryani",
    subcategory: "Egg Biryani",
    isVeg: false,
    regularPrice: 239,
    discountedPrice: 209,
    description: "Golden roasted masala eggs layered over aromatic basmati rice infused with mint, fried onions, and roasted whole spices.",
    image: "egg-biryani.jpg",
    fallback: "/images/dishes/chicken-dum-biryani.jpg",
    prepTime: 18,
    rating: 4.5,
    variations: [
      { name: "Single", price: 189, discountedPrice: 169, servingInfo: "Serves 1" },
      { name: "Full", price: 239, discountedPrice: 209, servingInfo: "Serves 1–2", isDefault: true },
    ],
    addons: ["Extra Raita", "Boiled Egg", "Double Salan"],
  },
  {
    name: "Royal Prawns Biryani",
    slug: "royal-prawns-biryani",
    categorySlug: "biryani",
    subcategory: "Seafood",
    isVeg: false,
    regularPrice: 449,
    discountedPrice: 399,
    description: "Juicy coastal prawns simmered in rich onion-tomato masala and steamed with delicate saffron basmati rice.",
    image: "prawns-biryani.jpg",
    fallback: "/images/dishes/mutton-dum-biryani.jpg",
    prepTime: 26,
    chefSpecial: true,
    rating: 4.7,
    variations: [
      { name: "Single", price: 339, discountedPrice: 299, servingInfo: "Serves 1" },
      { name: "Full", price: 449, discountedPrice: 399, servingInfo: "Serves 1–2", isDefault: true },
    ],
    addons: ["Extra Raita", "Double Salan"],
  },

  // STARTERS (5)
  {
    name: "Caption Cook Chicken 65",
    slug: "caption-cook-chicken-65",
    categorySlug: "starters",
    subcategory: "Non-Veg Starter",
    isVeg: false,
    regularPrice: 269,
    discountedPrice: 239,
    description: "Crisp boneless chicken tossed in vibrant red Telangana chili masala, yogurt glaze, fried curry leaves, and slit green chilies.",
    image: "chicken-65.jpg",
    prepTime: 16,
    bestseller: true,
    trending: true,
    featured: true,
    rating: 4.9,
    variations: [
      { name: "Half", price: 179, discountedPrice: 159, servingInfo: "6 pcs" },
      { name: "Full", price: 269, discountedPrice: 239, servingInfo: "12 pcs", isDefault: true },
    ],
    addons: ["Mint Chutney", "Onion Lemon Salad"],
  },
  {
    name: "Apollo Fish",
    slug: "apollo-fish",
    categorySlug: "starters",
    subcategory: "Seafood Starter",
    isVeg: false,
    regularPrice: 339,
    discountedPrice: 299,
    description: "Iconic Hyderabad-style crispy boneless fish fillets coated in smoky red garlic-chili glaze with tempered curry leaves.",
    image: "apollo-fish.jpg",
    prepTime: 18,
    bestseller: true,
    chefSpecial: true,
    featured: true,
    rating: 4.8,
    addons: ["Mint Chutney", "Onion Lemon Salad"],
  },
  {
    name: "Pepper Chicken Fry",
    slug: "pepper-chicken-fry",
    categorySlug: "starters",
    subcategory: "Non-Veg Starter",
    isVeg: false,
    regularPrice: 289,
    discountedPrice: 249,
    description: "Fiery cracked black pepper chicken dry-roasted with crushed garlic, shallots, fennel, and fragrant curry leaves.",
    image: "pepper-chicken.jpg",
    fallback: "/images/dishes/chicken-65.jpg",
    prepTime: 18,
    trending: true,
    rating: 4.7,
    addons: ["Mint Chutney"],
  },
  {
    name: "Crispy Paneer 65",
    slug: "crispy-paneer-65",
    categorySlug: "starters",
    subcategory: "Veg Starter",
    isVeg: true,
    regularPrice: 249,
    discountedPrice: 219,
    description: "Golden fried cottage cheese cubes tossed in tangy South Indian spice tempering with crisp curry leaves and green chilies.",
    image: "paneer-65.jpg",
    fallback: "/images/dishes/paneer-biryani.jpg",
    prepTime: 15,
    rating: 4.6,
    addons: ["Mint Chutney"],
  },
  {
    name: "Crispy Chilli Corn",
    slug: "crispy-chilli-corn",
    categorySlug: "starters",
    subcategory: "Veg Starter",
    isVeg: true,
    regularPrice: 199,
    discountedPrice: 169,
    description: "Crunchy sweet corn kernels lightly battered and dusted with roasted cumin, lime juice, bell peppers, and spring onions.",
    image: "crispy-corn.jpg",
    fallback: "/images/dishes/gobi-manchurian.jpg",
    prepTime: 14,
    trending: true,
    rating: 4.6,
    addons: ["Cheese Dip"],
  },

  // CHINESE (4)
  {
    name: "Chilli Chicken (Dry / Gravy)",
    slug: "chilli-chicken",
    categorySlug: "chinese",
    subcategory: "Wok Starter",
    isVeg: false,
    regularPrice: 279,
    discountedPrice: 249,
    description: "Wok-seared crispy chicken cubes tossed in dark soy, red chili paste, fresh ginger, crunchy bell peppers, and scallions.",
    image: "chilli-chicken.jpg",
    prepTime: 16,
    bestseller: true,
    trending: true,
    rating: 4.8,
    variations: [
      { name: "Dry", price: 279, discountedPrice: 249, servingInfo: "Starter", isDefault: true },
      { name: "Gravy", price: 299, discountedPrice: 269, servingInfo: "Pairs with rice" },
    ],
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Gobi Manchurian",
    slug: "gobi-manchurian",
    categorySlug: "chinese",
    subcategory: "Veg Wok",
    isVeg: true,
    regularPrice: 219,
    discountedPrice: 189,
    description: "Crispy golden cauliflower florets coated in our glossy garlic-soy-chili glaze and topped with chopped spring onions.",
    image: "gobi-manchurian.jpg",
    prepTime: 15,
    bestseller: true,
    rating: 4.7,
    variations: [
      { name: "Dry", price: 219, discountedPrice: 189, servingInfo: "Starter", isDefault: true },
      { name: "Gravy", price: 239, discountedPrice: 209, servingInfo: "Gravy" },
    ],
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Chicken Lollipop (6 Pcs)",
    slug: "chicken-lollipop",
    categorySlug: "chinese",
    subcategory: "Wok Starter",
    isVeg: false,
    regularPrice: 299,
    discountedPrice: 259,
    description: "Frenched crispy chicken drumettes marinated in ginger-garlic spices and glazed with sweet-spicy Schezwan chili sauce.",
    image: "chicken-lollipop.jpg",
    fallback: "/images/dishes/chilli-chicken.jpg",
    prepTime: 18,
    bestseller: true,
    rating: 4.8,
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Chilli Paneer",
    slug: "chilli-paneer",
    categorySlug: "chinese",
    subcategory: "Veg Wok",
    isVeg: true,
    regularPrice: 259,
    discountedPrice: 229,
    description: "Soft seared paneer cubes tossed over high flame with soy glaze, crushed garlic, green chilies, and tricolor capsicum.",
    image: "chilli-paneer.jpg",
    fallback: "/images/dishes/gobi-manchurian.jpg",
    prepTime: 15,
    rating: 4.6,
    addons: ["Schezwan Sauce"],
  },

  // TANDOORI (4)
  {
    name: "Smoky Tandoori Chicken",
    slug: "smoky-tandoori-chicken",
    categorySlug: "tandoori",
    subcategory: "Charcoal Grill",
    isVeg: false,
    regularPrice: 369,
    discountedPrice: 319,
    description: "Whole-leg chicken marinated overnight in hung curd, Kashmiri chili, and roasted spices, slow-charred inside our clay tandoor.",
    image: "tandoori-chicken.jpg",
    fallback: "/images/dishes/chicken-65.jpg",
    prepTime: 25,
    bestseller: true,
    chefSpecial: true,
    featured: true,
    rating: 4.9,
    variations: [
      { name: "Half (2 Pcs)", price: 369, discountedPrice: 319, servingInfo: "Serves 1–2", isDefault: true },
      { name: "Full (4 Pcs)", price: 679, discountedPrice: 599, servingInfo: "Serves 3–4" },
    ],
    addons: ["Mint Chutney", "Onion Lemon Salad"],
  },
  {
    name: "Charcoal Paneer Tikka",
    slug: "charcoal-paneer-tikka",
    categorySlug: "tandoori",
    subcategory: "Veg Grill",
    isVeg: true,
    regularPrice: 279,
    discountedPrice: 249,
    description: "Thick paneer slabs skewered with charred bell peppers & onions, brushed with mustard-spiced yogurt marinade and chaat masala.",
    image: "paneer-tikka.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 20,
    bestseller: true,
    rating: 4.7,
    addons: ["Mint Chutney"],
  },
  {
    name: "Chicken Tikka Skewers",
    slug: "chicken-tikka-skewers",
    categorySlug: "tandoori",
    subcategory: "Charcoal Grill",
    isVeg: false,
    regularPrice: 299,
    discountedPrice: 269,
    description: "Juicy boneless chicken morsels glazed in smoky saffron-chili marinade and fire-roasted for tender charred edges.",
    image: "chicken-tikka.jpg",
    fallback: "/images/dishes/chicken-65.jpg",
    prepTime: 20,
    rating: 4.8,
    addons: ["Mint Chutney"],
  },
  {
    name: "Murgh Malai Kebab",
    slug: "murgh-malai-kebab",
    categorySlug: "tandoori",
    subcategory: "Creamy Grill",
    isVeg: false,
    regularPrice: 319,
    discountedPrice: 289,
    description: "Melt-in-mouth chicken marinated in rich cream cheese, roasted cashew paste, green cardamom, and mild white pepper.",
    image: "malai-kebab.jpg",
    fallback: "/images/dishes/butter-chicken.jpg",
    prepTime: 22,
    chefSpecial: true,
    spiceLevels: ["Mild", "Medium"],
    rating: 4.8,
    addons: ["Mint Chutney", "Garlic Butter"],
  },

  // INDIAN CURRIES (5)
  {
    name: "Butter Chicken Masala",
    slug: "butter-chicken-masala",
    categorySlug: "indian-curries",
    subcategory: "North Indian",
    isVeg: false,
    regularPrice: 329,
    discountedPrice: 289,
    description: "Tandoor-roasted chicken tikka simmered in a silky velvety tomato-butter gravy enriched with fresh cream and roasted kasuri methi.",
    image: "butter-chicken.jpg",
    prepTime: 20,
    bestseller: true,
    chefSpecial: true,
    featured: true,
    spiceLevels: ["Mild", "Medium", "Spicy"],
    rating: 4.9,
    addons: ["Garlic Butter", "Extra Chicken Piece"],
  },
  {
    name: "Paneer Butter Masala",
    slug: "paneer-butter-masala",
    categorySlug: "indian-curries",
    subcategory: "Veg Curry",
    isVeg: true,
    regularPrice: 269,
    discountedPrice: 239,
    description: "Soft cottage cheese cubes cooked in a rich, lightly sweet golden-orange makhani gravy finished with butter swirl and cream.",
    image: "paneer-butter-masala.jpg",
    prepTime: 18,
    bestseller: true,
    featured: true,
    spiceLevels: ["Mild", "Medium"],
    rating: 4.8,
    addons: ["Garlic Butter"],
  },
  {
    name: "Kadai Chicken",
    slug: "kadai-chicken",
    categorySlug: "indian-curries",
    subcategory: "North Indian",
    isVeg: false,
    regularPrice: 309,
    discountedPrice: 279,
    description: "Succulent chicken simmered with freshly pounded coriander-red chili kadai masala, crisp capsicum, and caramelized onions.",
    image: "kadai-chicken.jpg",
    fallback: "/images/dishes/butter-chicken.jpg",
    prepTime: 22,
    rating: 4.7,
  },
  {
    name: "Mutton Rogan Josh",
    slug: "mutton-rogan-josh",
    categorySlug: "indian-curries",
    subcategory: "Royal Curry",
    isVeg: false,
    regularPrice: 419,
    discountedPrice: 379,
    description: "Slow-braised tender lamb cooked in aromatic Kashmiri red chili, fennel, dry ginger, and spiced yogurt gravy.",
    image: "mutton-rogan-josh.jpg",
    fallback: "/images/dishes/mutton-dum-biryani.jpg",
    prepTime: 26,
    chefSpecial: true,
    rating: 4.8,
  },
  {
    name: "Dal Makhani",
    slug: "dal-makhani",
    categorySlug: "indian-curries",
    subcategory: "Lentils",
    isVeg: true,
    regularPrice: 229,
    discountedPrice: 199,
    description: "Whole black lentils simmered overnight over gentle embers with butter, slow-reduced tomato puree, and fresh cream.",
    image: "dal-makhani.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 16,
    spiceLevels: ["Mild", "Medium"],
    rating: 4.7,
    addons: ["Garlic Butter"],
  },

  // FRIED RICE (3)
  {
    name: "Wok Chicken Fried Rice",
    slug: "wok-chicken-fried-rice",
    categorySlug: "fried-rice",
    isVeg: false,
    regularPrice: 239,
    discountedPrice: 209,
    description: "Fluffy long-grain rice wok-tossed over high heat with juicy shredded chicken, egg ribbons, carrots, pepper, and scallions.",
    image: "chicken-fried-rice.jpg",
    prepTime: 15,
    bestseller: true,
    trending: true,
    rating: 4.7,
    addons: ["Schezwan Sauce", "Boiled Egg"],
  },
  {
    name: "Veg Fried Rice",
    slug: "veg-fried-rice",
    categorySlug: "fried-rice",
    isVeg: true,
    regularPrice: 189,
    discountedPrice: 159,
    description: "Classic street-style vegetarian fried rice loaded with finely diced French beans, carrots, cabbage, garlic, and spring onion.",
    image: "veg-fried-rice.jpg",
    fallback: "/images/dishes/chicken-fried-rice.jpg",
    prepTime: 14,
    rating: 4.5,
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Schezwan Egg Fried Rice",
    slug: "schezwan-egg-fried-rice",
    categorySlug: "fried-rice",
    isVeg: false,
    regularPrice: 229,
    discountedPrice: 199,
    description: "Bold fiery Schezwan sauce tossed with fluffy rice, scrambled farm eggs, garlic slivers, and crisp bell peppers.",
    image: "egg-fried-rice.jpg",
    fallback: "/images/dishes/chicken-fried-rice.jpg",
    prepTime: 15,
    rating: 4.6,
    addons: ["Schezwan Sauce", "Boiled Egg"],
  },

  // NOODLES (3)
  {
    name: "Veg Hakka Noodles",
    slug: "veg-hakka-noodles",
    categorySlug: "noodles",
    isVeg: true,
    regularPrice: 189,
    discountedPrice: 169,
    description: "Springy hand-tossed noodles wok-fried with crisp julienned carrots, bell peppers, cabbage, soy sauce, and white pepper.",
    image: "veg-hakka-noodles.jpg",
    fallback: "/images/dishes/chicken-fried-rice.jpg",
    prepTime: 14,
    trending: true,
    rating: 4.6,
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Chicken Soft Noodles",
    slug: "chicken-soft-noodles",
    categorySlug: "noodles",
    isVeg: false,
    regularPrice: 239,
    discountedPrice: 209,
    description: "Tender stir-fried chicken strips tossed with silky chow mein noodles, scrambled egg, fresh garlic, and crunchy scallions.",
    image: "chicken-noodles.jpg",
    fallback: "/images/dishes/chicken-fried-rice.jpg",
    prepTime: 15,
    rating: 4.7,
    addons: ["Schezwan Sauce"],
  },
  {
    name: "Fiery Schezwan Noodles",
    slug: "fiery-schezwan-noodles",
    categorySlug: "noodles",
    isVeg: false,
    regularPrice: 259,
    discountedPrice: 229,
    description: "Spicy red chili-garlic Schezwan noodles packed with smoky veggies, crispy chicken bits, and toasted sesame.",
    image: "schezwan-noodles.jpg",
    fallback: "/images/dishes/chilli-chicken.jpg",
    prepTime: 16,
    rating: 4.7,
    addons: ["Schezwan Sauce"],
  },

  // BREADS (4)
  {
    name: "Garlic Butter Naan",
    slug: "garlic-butter-naan",
    categorySlug: "breads",
    isVeg: true,
    regularPrice: 69,
    discountedPrice: 59,
    description: "Soft leavened flatbread baked inside the clay tandoor and finished with roasted minced garlic, melted butter, and coriander.",
    image: "garlic-naan.jpg",
    fallback: "/images/dishes/butter-chicken.jpg",
    prepTime: 8,
    bestseller: true,
    rating: 4.9,
  },
  {
    name: "Classic Butter Naan",
    slug: "classic-butter-naan",
    categorySlug: "breads",
    isVeg: true,
    regularPrice: 59,
    discountedPrice: 49,
    description: "Pillowy blistered tandoori naan brushed generously with pure creamery butter.",
    image: "butter-naan.jpg",
    fallback: "/images/dishes/butter-chicken.jpg",
    prepTime: 8,
    rating: 4.7,
  },
  {
    name: "Tandoori Roti",
    slug: "tandoori-roti",
    categorySlug: "breads",
    isVeg: true,
    regularPrice: 39,
    description: "Wholesome whole-wheat flatbread crisped on hot clay walls for earthy smoky aroma.",
    image: "tandoori-roti.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 7,
    rating: 4.5,
  },
  {
    name: "Cheese Garlic Naan",
    slug: "cheese-garlic-naan",
    categorySlug: "breads",
    isVeg: true,
    regularPrice: 99,
    discountedPrice: 89,
    description: "Warm naan stuffed with molten mozzarella & cheddar cheese, brushed with garlic herb butter.",
    image: "cheese-naan.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 10,
    trending: true,
    rating: 4.8,
  },

  // VEG SPECIALS (3)
  {
    name: "Kaju Paneer Royal",
    slug: "kaju-paneer-royal",
    categorySlug: "veg-specials",
    isVeg: true,
    regularPrice: 299,
    discountedPrice: 269,
    description: "Golden roasted cashews and soft paneer cubes folded into a lush saffron-cardamom onion-tomato gravy.",
    image: "kaju-paneer.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 18,
    chefSpecial: true,
    rating: 4.8,
  },
  {
    name: "Palak Paneer",
    slug: "palak-paneer",
    categorySlug: "veg-specials",
    isVeg: true,
    regularPrice: 249,
    discountedPrice: 219,
    description: "Fresh velvety spinach puree tempered with roasted cumin and garlic, simmered gently with tender cottage cheese.",
    image: "palak-paneer.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 17,
    rating: 4.6,
  },
  {
    name: "Veg Kolhapuri",
    slug: "veg-kolhapuri",
    categorySlug: "veg-specials",
    isVeg: true,
    regularPrice: 239,
    discountedPrice: 209,
    description: "Seasonal vegetables simmered in bold roasted coconut, sesame, and red chili Kolhapuri spice paste.",
    image: "veg-kolhapuri.jpg",
    fallback: "/images/dishes/paneer-butter-masala.jpg",
    prepTime: 18,
    rating: 4.5,
  },

  // NON-VEG SPECIALS (2)
  {
    name: "Telangana Natukodi Pulusu",
    slug: "telangana-natukodi-pulusu",
    categorySlug: "non-veg-specials",
    isVeg: false,
    regularPrice: 369,
    discountedPrice: 329,
    description: "Authentic Warangal country-chicken curry slow-simmered with roasted poppy seeds, coriander, ginger, and fiery local chilies.",
    image: "natukodi-pulusu.jpg",
    fallback: "/images/dishes/butter-chicken.jpg",
    prepTime: 28,
    chefSpecial: true,
    bestseller: true,
    rating: 4.9,
    stockCount: 18,
  },
  {
    name: "Gongura Mutton Curry",
    slug: "gongura-mutton-curry",
    categorySlug: "non-veg-specials",
    isVeg: false,
    regularPrice: 439,
    discountedPrice: 399,
    description: "Tangy sorrel leaves (gongura) slow-cooked with succulent mutton pieces, garlic tadka, and aromatic Telangana spices.",
    image: "gongura-mutton.jpg",
    fallback: "/images/dishes/mutton-dum-biryani.jpg",
    prepTime: 30,
    chefSpecial: true,
    rating: 4.8,
    stockCount: 12,
  },

  // FAMILY COMBOS (2)
  {
    name: "Warangal Family Biryani Feast",
    slug: "warangal-family-biryani-feast",
    categorySlug: "family-combos",
    isVeg: false,
    regularPrice: 1299,
    discountedPrice: 999,
    description: "1 Family Pack Chicken Dum Biryani + 1 Full Chicken 65 + 4 Fresh Lime Mint Sodas + Extra Raita & Mirchi ka Salan. Serves 4–5.",
    image: "family-biryani-combo.jpg",
    prepTime: 28,
    bestseller: true,
    chefSpecial: true,
    featured: true,
    rating: 4.9,
    addons: ["Extra Raita", "Double Salan", "Boiled Egg"],
  },
  {
    name: "Weekend Curry & Naan Combo",
    slug: "weekend-curry-naan-combo",
    categorySlug: "family-combos",
    isVeg: true,
    regularPrice: 899,
    discountedPrice: 699,
    description: "1 Paneer Butter Masala + 1 Dal Makhani + 4 Garlic Butter Naans + 1 Veg Biryani (Half) + 2 Gulab Jamun. Ideal for 3–4 guests.",
    image: "family-biryani-combo.jpg",
    prepTime: 25,
    trending: true,
    rating: 4.8,
  },

  // DESSERTS (3)
  {
    name: "Warm Gulab Jamun (2 Pcs)",
    slug: "warm-gulab-jamun",
    categorySlug: "desserts",
    isVeg: true,
    regularPrice: 119,
    discountedPrice: 99,
    description: "Soft khoya dumplings dipped in fragrant saffron-cardamom sugar syrup, topped with crushed pistachios and dried rose petals.",
    image: "gulab-jamun.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 6,
    bestseller: true,
    spiceLevels: [],
    rating: 4.8,
  },
  {
    name: "Hyderabadi Double Ka Meetha",
    slug: "hyderabadi-double-ka-meetha",
    categorySlug: "desserts",
    isVeg: true,
    regularPrice: 149,
    discountedPrice: 129,
    description: "Royal ghee-toasted bread pudding steeped in saffron rabri, roasted cashews, almonds, and aromatic cardamom.",
    image: "double-ka-meetha.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 8,
    chefSpecial: true,
    spiceLevels: [],
    rating: 4.8,
  },
  {
    name: "Royal Saffron Rasmalai",
    slug: "royal-saffron-rasmalai",
    categorySlug: "desserts",
    isVeg: true,
    regularPrice: 159,
    discountedPrice: 139,
    description: "Chilled cloud-soft paneer discs soaked in creamy kesar-pista milk thickened with slow-reduced malai.",
    image: "rasmalai.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 5,
    spiceLevels: [],
    rating: 4.7,
  },

  // BEVERAGES (3)
  {
    name: "Thick Mango Lassi",
    slug: "thick-mango-lassi",
    categorySlug: "beverages",
    isVeg: true,
    regularPrice: 129,
    discountedPrice: 99,
    description: "Creamy churned curd blended with ripe Alphonso mango pulp, saffron strands, and crushed pistachios.",
    image: "mango-lassi.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 5,
    bestseller: true,
    spiceLevels: [],
    rating: 4.8,
  },
  {
    name: "Mint Fresh Lime Soda",
    slug: "mint-fresh-lime-soda",
    categorySlug: "beverages",
    isVeg: true,
    regularPrice: 89,
    discountedPrice: 69,
    description: "Sparkling chilled soda infused with hand-squeezed lime, crushed garden mint, and black salt.",
    image: "fresh-lime-soda.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 4,
    spiceLevels: [],
    rating: 4.7,
  },
  {
    name: "Irani Dum Masala Chai",
    slug: "irani-dum-masala-chai",
    categorySlug: "beverages",
    isVeg: true,
    regularPrice: 69,
    discountedPrice: 55,
    description: "Slow-brewed rich milk tea steeped with freshly crushed cardamom, ginger, and aromatic masala spices.",
    image: "masala-chai.jpg",
    fallback: "/images/dishes/family-biryani-combo.jpg",
    prepTime: 6,
    spiceLevels: [],
    rating: 4.8,
  },
];

const ADDONS = [
  { name: "Extra Raita", category: "Dip", price: 35, isVeg: true },
  { name: "Double Salan", category: "Side", price: 45, isVeg: true },
  { name: "Boiled Egg", category: "Extra", price: 25, isVeg: false },
  { name: "Extra Chicken Piece", category: "Extra", price: 89, isVeg: false },
  { name: "Mint Chutney", category: "Dip", price: 25, isVeg: true },
  { name: "Onion Lemon Salad", category: "Side", price: 30, isVeg: true },
  { name: "Schezwan Sauce", category: "Dip", price: 35, isVeg: true },
  { name: "Cheese Dip", category: "Dip", price: 45, isVeg: true },
  { name: "Garlic Butter", category: "Extra", price: 25, isVeg: true },
];

const WARANGAL_AREAS = [
  { name: "Hanamkonda", city: "Warangal", pincodes: ["506001"], minOrderValue: 199, baseDeliveryFee: 29, perKmFee: 6, freeDeliveryThreshold: 599, estimatedMins: 28, lat: 18.0005, lng: 79.5663 },
  { name: "Kazipet", city: "Warangal", pincodes: ["506003"], minOrderValue: 249, baseDeliveryFee: 35, perKmFee: 7, freeDeliveryThreshold: 699, estimatedMins: 35, lat: 17.9776, lng: 79.5122 },
  { name: "Warangal Chowrasta", city: "Warangal", pincodes: ["506002"], minOrderValue: 199, baseDeliveryFee: 25, perKmFee: 5, freeDeliveryThreshold: 499, estimatedMins: 22, lat: 17.9784, lng: 79.5941 },
  { name: "Subedari", city: "Warangal", pincodes: ["506004"], minOrderValue: 199, baseDeliveryFee: 30, perKmFee: 6, freeDeliveryThreshold: 599, estimatedMins: 30, lat: 18.0124, lng: 79.5612 },
  { name: "Nakkalagutta", city: "Warangal", pincodes: ["506005"], minOrderValue: 249, baseDeliveryFee: 32, perKmFee: 7, freeDeliveryThreshold: 649, estimatedMins: 32, lat: 18.0048, lng: 79.5754 },
  { name: "Hunter Road", city: "Warangal", pincodes: ["506009"], minOrderValue: 249, baseDeliveryFee: 39, perKmFee: 8, freeDeliveryThreshold: 699, estimatedMins: 38, lat: 17.9911, lng: 79.5441 },
];

const FIRST_NAMES = [
  "Arjun", "Priya", "Sai", "Divya", "Karthik", "Sneha", "Rahul", "Ananya", "Vikram", "Pooja",
  "Harish", "Kavya", "Rohan", "Neha", "Nikhil", "Swathi", "Sandeep", "Meghana", "Varun", "Ritu",
  "Ajay", "Deepika", "Tarun", "Bhavana", "Manoj", "Shruti", "Praveen", "Lakshmi", "Kiran", "Keerthi",
];
const LAST_NAMES = ["Reddy", "Rao", "Goud", "Sharma", "Naidu", "Varma", "Patel", "Chary", "Kumar", "Nair"];

async function main() {
  console.log("Seeding Caption Cook database...");

  // 1. Roles
  const roleDefs = [
    { name: "SUPER_ADMIN", displayName: "Super Admin", description: "Complete platform management", permissions: ["*"] },
    { name: "KITCHEN_STAFF", displayName: "Kitchen Staff", description: "Kitchen Display System & KOT management", permissions: ["kitchen:read", "kitchen:write", "print:read", "print:write"] },
    { name: "DELIVERY_MANAGER", displayName: "Delivery Manager", description: "Delivery dispatching & tracking", permissions: ["delivery:read", "delivery:write", "orders:read"] },
    { name: "STAFF", displayName: "Restaurant Staff", description: "Order monitoring & menu viewing", permissions: ["orders:read", "menu:read"] },
    { name: "CUSTOMER", displayName: "Customer", description: "Food ordering & account access", permissions: ["customer:self"] },
  ];

  const roles = new Map<string, string>();
  for (const r of roleDefs) {
    const up = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description, permissions: JSON.stringify(r.permissions) },
      create: { name: r.name, displayName: r.displayName, description: r.description, permissions: JSON.stringify(r.permissions) },
    });
    roles.set(r.name, up.id);
  }

  // 2. Demo Admin / Kitchen / Delivery / Customer accounts
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@captioncook.demo" },
    update: { passwordHash: hashPassword("Admin@123"), roleId: roles.get("SUPER_ADMIN")!, isDemo: true, isActive: true },
    create: {
      email: "admin@captioncook.demo",
      phone: "9000000001",
      name: "Laxman (Admin Demo)",
      passwordHash: hashPassword("Admin@123"),
      roleId: roles.get("SUPER_ADMIN")!,
      isDemo: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "kitchen@captioncook.demo" },
    update: { passwordHash: hashPassword("Kitchen@123"), roleId: roles.get("KITCHEN_STAFF")!, isDemo: true, isActive: true },
    create: {
      email: "kitchen@captioncook.demo",
      phone: "9000000002",
      name: "Head Chef (Kitchen Demo)",
      passwordHash: hashPassword("Kitchen@123"),
      roleId: roles.get("KITCHEN_STAFF")!,
      isDemo: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "delivery@captioncook.demo" },
    update: { passwordHash: hashPassword("Delivery@123"), roleId: roles.get("DELIVERY_MANAGER")!, isDemo: true, isActive: true },
    create: {
      email: "delivery@captioncook.demo",
      phone: "9000000003",
      name: "Dispatch Lead (Delivery Demo)",
      passwordHash: hashPassword("Delivery@123"),
      roleId: roles.get("DELIVERY_MANAGER")!,
      isDemo: true,
    },
  });

  const demoCustomer = await prisma.user.upsert({
    where: { email: "customer@captioncook.demo" },
    update: { passwordHash: hashPassword("Customer@123"), roleId: roles.get("CUSTOMER")!, isDemo: true, isActive: true },
    create: {
      email: "customer@captioncook.demo",
      phone: "9000000004",
      name: "Aarav Reddy (Demo)",
      passwordHash: hashPassword("Customer@123"),
      roleId: roles.get("CUSTOMER")!,
      isDemo: true,
    },
  });

  // 3. Additional 29 fictional customers (total 30)
  const customerList = [demoCustomer];
  for (let i = 1; i < 30; i++) {
    const email = `guest${i}@captioncook.demo`;
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[i % LAST_NAMES.length];
    const u = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        phone: `9000010${String(i).padStart(3, "0")}`,
        name: `${first} ${last}`,
        passwordHash: hashPassword("Customer@123"),
        roleId: roles.get("CUSTOMER")!,
        isDemo: true,
      },
    });
    customerList.push(u);
  }

  // Ensure demo customer has saved addresses
  const existingAddrCount = await prisma.customerAddress.count({ where: { userId: demoCustomer.id } });
  if (existingAddrCount === 0) {
    await prisma.customerAddress.createMany({
      data: [
        {
          userId: demoCustomer.id,
          label: "Home",
          recipient: "Aarav Reddy",
          phone: "9000000004",
          doorNo: "2-4-118 (Demo)",
          street: "Naim Nagar Main Road",
          area: "Hanamkonda",
          landmark: "Near Public Garden",
          city: "Warangal",
          state: "Telangana",
          pincode: "506001",
          latitude: 18.0005,
          longitude: 79.5663,
          isDefault: true,
        },
        {
          userId: demoCustomer.id,
          label: "Work",
          recipient: "Aarav Reddy",
          phone: "9000000004",
          doorNo: "Plot 14, 2nd Floor (Demo)",
          street: "Kazipet Station Road",
          area: "Kazipet",
          landmark: "Opposite NIT Arch",
          city: "Warangal",
          state: "Telangana",
          pincode: "506003",
          latitude: 17.9776,
          longitude: 79.5122,
          isDefault: false,
        },
      ],
    });
  }

  // 4. Addons
  const addonMap = new Map<string, string>();
  for (const a of ADDONS) {
    const up = await prisma.addon.upsert({
      where: { name: a.name },
      update: { category: a.category, price: a.price, isVeg: a.isVeg },
      create: a,
    });
    addonMap.set(a.name, up.id);
  }

  // 5. Categories
  const categoryMap = new Map<string, string>();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const up = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        description: c.description,
        imageUrl: imgOrFallback(c.image),
        sortOrder: i,
        isFeatured: c.featured,
      },
      create: {
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: imgOrFallback(c.image),
        sortOrder: i,
        isFeatured: c.featured,
      },
    });
    categoryMap.set(c.slug, up.id);
  }

  // 6. Food Items (46 dishes!)
  const menuItems = [];
  for (const d of DISHES) {
    const catId = categoryMap.get(d.categorySlug)!;
    const resolvedImg = imgOrFallback(d.image, d.fallback || "/images/dishes/chicken-dum-biryani.jpg");
    const up = await prisma.menuItem.upsert({
      where: { slug: d.slug },
      update: {
        name: d.name,
        description: d.description,
        categoryId: catId,
        subcategory: d.subcategory ?? null,
        isVeg: d.isVeg,
        regularPrice: d.regularPrice,
        discountedPrice: d.discountedPrice ?? null,
        imageUrl: resolvedImg,
        galleryJson: JSON.stringify([resolvedImg]),
        spiceLevelsJson: JSON.stringify(d.spiceLevels ?? ["Mild", "Medium", "Spicy"]),
        prepTimeMinutes: d.prepTime ?? 18,
        stockCount: d.stockCount ?? null,
        isBestseller: Boolean(d.bestseller),
        isChefSpecial: Boolean(d.chefSpecial),
        isTrending: Boolean(d.trending),
        isFeatured: Boolean(d.featured),
        rating: d.rating ?? 4.6,
        reviewCount: 24 + (d.slug.length * 7) % 140,
      },
      create: {
        name: d.name,
        slug: d.slug,
        description: d.description,
        categoryId: catId,
        subcategory: d.subcategory ?? null,
        isVeg: d.isVeg,
        regularPrice: d.regularPrice,
        discountedPrice: d.discountedPrice ?? null,
        imageUrl: resolvedImg,
        galleryJson: JSON.stringify([resolvedImg]),
        spiceLevelsJson: JSON.stringify(d.spiceLevels ?? ["Mild", "Medium", "Spicy"]),
        prepTimeMinutes: d.prepTime ?? 18,
        stockCount: d.stockCount ?? null,
        isBestseller: Boolean(d.bestseller),
        isChefSpecial: Boolean(d.chefSpecial),
        isTrending: Boolean(d.trending),
        isFeatured: Boolean(d.featured),
        rating: d.rating ?? 4.6,
        reviewCount: 24 + (d.slug.length * 7) % 140,
      },
    });
    menuItems.push(up);

    // Sync variations if defined
    if (d.variations && d.variations.length > 0) {
      const existingVars = await prisma.foodVariation.count({ where: { menuItemId: up.id } });
      if (existingVars === 0) {
        for (let i = 0; i < d.variations.length; i++) {
          const v = d.variations[i];
          await prisma.foodVariation.create({
            data: {
              menuItemId: up.id,
              name: v.name,
              price: v.price,
              discountedPrice: v.discountedPrice ?? null,
              servingInfo: v.servingInfo,
              isDefault: Boolean(v.isDefault),
              sortOrder: i,
            },
          });
        }
      }
    }

    // Link addons
    for (const aName of d.addons || []) {
      const aId = addonMap.get(aName);
      if (aId) {
        await prisma.menuItemAddon.upsert({
          where: { menuItemId_addonId: { menuItemId: up.id, addonId: aId } },
          update: {},
          create: { menuItemId: up.id, addonId: aId },
        });
      }
    }
  }

  // 7. Coupons (5 coupons)
  const coupons = [
    {
      code: "WELCOME150",
      title: "First Order Treat",
      description: "Flat ₹150 off on your very first Caption Cook order above ₹499.",
      discountType: "FLAT",
      discountValue: 150,
      minOrderValue: 499,
      usageLimitPerUser: 1,
      firstOrderOnly: true,
    },
    {
      code: "BIRYANI20",
      title: "20% Off Biryanis",
      description: "Save 20% up to ₹180 on all royal dum & fry piece biryanis.",
      discountType: "PERCENT",
      discountValue: 20,
      minOrderValue: 349,
      maxDiscount: 180,
      usageLimitPerUser: 5,
      categoryId: categoryMap.get("biryani")!,
    },
    {
      code: "FREEDEL",
      title: "Zero Delivery Fee",
      description: "Enjoy complimentary delivery across Warangal on orders above ₹299.",
      discountType: "FREE_DELIVERY",
      discountValue: 0,
      minOrderValue: 299,
      usageLimitPerUser: 10,
    },
    {
      code: "FAMILY250",
      title: "Family Feast Savings",
      description: "Flat ₹250 off on weekend orders above ₹1099.",
      discountType: "FLAT",
      discountValue: 250,
      minOrderValue: 1099,
      usageLimitPerUser: 3,
    },
    {
      code: "FEAST15",
      title: "15% Instant Off",
      description: "15% off up to ₹200 on orders above ₹599 — no category restriction.",
      discountType: "PERCENT",
      discountValue: 15,
      minOrderValue: 599,
      maxDiscount: 200,
      usageLimitPerUser: 5,
    },
  ];

  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: { ...c, isActive: true, validUntil: new Date(Date.now() + 180 * 86400000) },
      create: { ...c, isActive: true, validUntil: new Date(Date.now() + 180 * 86400000) },
    });
  }

  // 8. Banners (4 banners)
  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({
      data: [
        {
          title: "Royal Dum Biryani, Crafted in Warangal",
          subtitle: "Slow-cooked aged basmati, hand-ground Telangana spices & tender marinated cuts delivered piping hot to your door.",
          badge: "Signature Handi",
          imageUrl: heroOrFallback("hero-biryani.jpg"),
          ctaText: "Order Now",
          ctaLink: "/menu?category=biryani",
          placement: "HERO",
          sortOrder: 0,
        },
        {
          title: "Smoky Charcoal Tandoor Nights",
          subtitle: "Freshly charred chicken tikka, smoky tandoori legs, and melt-in-mouth paneer skewers straight from the clay oven.",
          badge: "Chef's Special",
          imageUrl: heroOrFallback("hero-tandoori.jpg", "/images/hero-biryani.jpg"),
          ctaText: "Explore Tandoori",
          ctaLink: "/menu?category=tandoori",
          placement: "PROMO",
          sortOrder: 1,
        },
        {
          title: "Grand Family Feast Combos — Save ₹300",
          subtitle: "Curated weekend spreads for 4–5 guests with Family Biryani, starters, chilled sodas, raita & mirchi ka salan.",
          badge: "Limited Combo",
          imageUrl: imgOrFallback("family-biryani-combo.jpg"),
          ctaText: "View Combos",
          ctaLink: "/menu?category=family-combos",
          placement: "PROMO",
          sortOrder: 2,
        },
        {
          title: "20% Off All Biryanis — Code BIRYANI20",
          subtitle: "Apply BIRYANI20 at checkout on orders above ₹349. Max savings ₹180.",
          badge: "Festival Offer",
          imageUrl: heroOrFallback("hero-combo.jpg", "/images/dishes/family-biryani-combo.jpg"),
          ctaText: "Claim Offer",
          ctaLink: "/offers",
          placement: "OFFER",
          sortOrder: 3,
        },
      ],
    });
  }

  // 9. Promotions (3)
  if ((await prisma.promotion.count()) === 0) {
    await prisma.promotion.createMany({
      data: [
        {
          title: "First Order Flat ₹150 Off",
          subtitle: "New to Caption Cook? Welcome aboard!",
          description: "Use WELCOME150 on your first order of ₹499 or more across the entire menu.",
          badgeText: "NEW GUEST",
          couponCode: "WELCOME150",
          imageUrl: imgOrFallback("chicken-dum-biryani.jpg"),
          promoType: "OFFER",
          endsAt: new Date(Date.now() + 90 * 86400000),
        },
        {
          title: "Weekend Family Biryani Pack",
          subtitle: "Feeds 4–5 hungry guests",
          description: "Includes Family Pack Chicken Dum Biryani, Chicken 65, 4 Lime Mint Sodas & double salan for just ₹999.",
          badgeText: "SAVE ₹300",
          couponCode: "FAMILY250",
          imageUrl: imgOrFallback("family-biryani-combo.jpg"),
          promoType: "COMBO",
          endsAt: new Date(Date.now() + 60 * 86400000),
        },
        {
          title: "Zero Delivery Fee across Warangal",
          subtitle: "Hanamkonda • Kazipet • Chowrasta",
          description: "Free hyperlocal delivery on orders above ₹299 with code FREEDEL.",
          badgeText: "FREE DELIVERY",
          couponCode: "FREEDEL",
          imageUrl: imgOrFallback("apollo-fish.jpg"),
          promoType: "FLASH",
          endsAt: new Date(Date.now() + 45 * 86400000),
        },
      ],
    });
  }

  // 10. Delivery Areas (6 Warangal / Hanamkonda / Kazipet zones)
  for (const a of WARANGAL_AREAS) {
    await prisma.deliveryArea.upsert({
      where: { name: a.name },
      update: {
        city: a.city,
        pincodesJson: JSON.stringify(a.pincodes),
        minOrderValue: a.minOrderValue,
        baseDeliveryFee: a.baseDeliveryFee,
        perKmFee: a.perKmFee,
        freeDeliveryThreshold: a.freeDeliveryThreshold,
        estimatedMins: a.estimatedMins,
        latitude: a.lat,
        longitude: a.lng,
      },
      create: {
        name: a.name,
        city: a.city,
        pincodesJson: JSON.stringify(a.pincodes),
        minOrderValue: a.minOrderValue,
        baseDeliveryFee: a.baseDeliveryFee,
        perKmFee: a.perKmFee,
        freeDeliveryThreshold: a.freeDeliveryThreshold,
        estimatedMins: a.estimatedMins,
        latitude: a.lat,
        longitude: a.lng,
      },
    });
  }

  // 11. 3 Simulated Delivery Partners (different costs & speeds for smart auto-selection)
  const partners = [
    {
      code: "SIM_ECO",
      name: "EcoFleet Local (Simulated)",
      providerType: "SIMULATED",
      isEnabled: true,
      isSimulated: true,
      baseCost: 22,
      costPerKm: 5,
      avgPickupMins: 12,
      avgSpeedKmph: 18,
      priorityRank: 2,
      reliabilityPct: 95.4,
      healthStatus: "OK",
    },
    {
      code: "SIM_EXPRESS",
      name: "FlashDrop Express (Simulated)",
      providerType: "SIMULATED",
      isEnabled: true,
      isSimulated: true,
      baseCost: 42,
      costPerKm: 9,
      avgPickupMins: 5,
      avgSpeedKmph: 29,
      priorityRank: 1,
      reliabilityPct: 99.1,
      healthStatus: "OK",
    },
    {
      code: "SIM_SWIFT",
      name: "SwiftRider City (Simulated)",
      providerType: "SIMULATED",
      isEnabled: true,
      isSimulated: true,
      baseCost: 30,
      costPerKm: 6.5,
      avgPickupMins: 8,
      avgSpeedKmph: 24,
      priorityRank: 3,
      reliabilityPct: 97.8,
      healthStatus: "OK",
    },
  ];

  const partnerRecords = [];
  for (const p of partners) {
    const up = await prisma.deliveryPartner.upsert({
      where: { code: p.code },
      update: p,
      create: p,
    });
    partnerRecords.push(up);
  }

  // 12. Notification Templates (WhatsApp + SMS)
  const eventTemplates = [
    { eventKey: "ORDER_CONFIRMED", title: "Order Confirmed", body: "Hi {{customerName}}, your Caption Cook order {{orderNumber}} for {{total}} is received! Est. delivery: {{eta}}." },
    { eventKey: "ORDER_ACCEPTED", title: "Order Accepted", body: "Great news {{customerName}}! Caption Cook has accepted {{orderNumber}}. Our chefs are warming up the handi!" },
    { eventKey: "PREPARING", title: "Preparing Food", body: "Your meal for {{orderNumber}} is now being freshly prepared by our kitchen team." },
    { eventKey: "FOOD_READY", title: "Food Ready", body: "Order {{orderNumber}} is packed piping hot and waiting for delivery pickup!" },
    { eventKey: "RIDER_ASSIGNED", title: "Delivery Partner Assigned", body: "Rider {{riderName}} ({{partnerName}}) is assigned to {{orderNumber}}. ETA: {{eta}}." },
    { eventKey: "OUT_FOR_DELIVERY", title: "Out for Delivery", body: "Order {{orderNumber}} is on the way! Track live in your Caption Cook account." },
    { eventKey: "DELIVERED", title: "Order Delivered", body: "Order {{orderNumber}} delivered! Good Food. Great Mood. — Thank you for ordering from Caption Cook!" },
    { eventKey: "CANCELLED", title: "Order Cancelled", body: "Your order {{orderNumber}} has been cancelled. Eligible refunds are initiated automatically." },
    { eventKey: "OTP_LOGIN", title: "Login OTP", body: "Your Caption Cook verification OTP is {{otp}}. Valid for 5 minutes. Do not share with anyone." },
    { eventKey: "REGISTER", title: "Welcome Message", body: "Welcome to Caption Cook, {{customerName}}! Use code WELCOME150 for ₹150 off your first order." },
    { eventKey: "PAYMENT_CONFIRMED", title: "Payment Received", body: "We received {{total}} for Caption Cook order {{orderNumber}}. Thank you!" },
    { eventKey: "REFUND_CONFIRMED", title: "Refund Processed", body: "Refund for order {{orderNumber}} ({{total}}) has been processed in demo mode." },
  ];

  for (const t of eventTemplates) {
    for (const channel of ["WHATSAPP", "SMS"] as const) {
      await prisma.notificationTemplate.upsert({
        where: { eventKey_channel: { eventKey: t.eventKey, channel } },
        update: { title: t.title, body: t.body },
        create: { eventKey: t.eventKey, channel, title: t.title, body: t.body, isEnabled: true, isApproved: true },
      });
    }
  }

  // 13. Settings defaults
  const defaultSettings: [string, string, string][] = [
    ["brandName", "Caption Cook", "RESTAURANT"],
    ["tagline", "Good Food. Great Mood.", "RESTAURANT"],
    ["ownerName", "Laxman", "RESTAURANT"],
    ["city", "Warangal", "RESTAURANT"],
    ["state", "Telangana", "RESTAURANT"],
    ["country", "India", "RESTAURANT"],
    ["currency", "INR", "RESTAURANT"],
    ["timezone", "Asia/Kolkata", "RESTAURANT"],
    ["address", "Editable in Admin Settings — Warangal, Telangana (Demo Location)", "RESTAURANT"],
    ["phone", "Configure in Admin Settings", "RESTAURANT"],
    ["whatsapp", "919391215674", "RESTAURANT"],
    ["email", "contact@captioncook.demo", "RESTAURANT"],
    ["operatingHours", "Configure in Admin Settings (e.g. 11:30 AM – 11:00 PM)", "RESTAURANT"],
    ["gstPct", "5", "TAX"],
    ["packagingFee", "20", "TAX"],
    ["defaultMinOrderValue", "199", "DELIVERY"],
    ["deliveryPaused", "false", "DELIVERY"],
    ["autoPrintKot", "true", "PRINTER"],
    ["printerPaperWidth", "80mm", "PRINTER"],
    ["printerTarget", "SIMULATED_KITCHEN_1", "PRINTER"],
    ["deliverySelectionMode", "BALANCED", "DELIVERY"],
    ["autoAssignDeliveryOnReady", "false", "DELIVERY"],
  ];

  for (const [key, value, group] of defaultSettings) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value, group },
    });
  }

  // 14. Reviews (Clearly labelled demo reviews)
  if ((await prisma.review.count()) === 0) {
    const demoReviews = [
      { author: "Pranay K.", rating: 5, comment: "Hyderabadi Chicken Dum Biryani tasted authentically layered and aromatic. Packaging kept it steaming hot in Hanamkonda." },
      { author: "Swathi R.", rating: 5, comment: "Apollo Fish and Chicken 65 were ridiculously crisp and spicy! Best weekend order in Warangal." },
      { author: "Manideep G.", rating: 5, comment: "Ordered the Family Biryani Feast for Sunday lunch — everyone loved the double salan and fresh lime sodas!" },
      { author: "Lavanya M.", rating: 4, comment: "Butter Chicken with Garlic Naan is silky and balanced. Loved the quick live tracking updates." },
      { author: "Rakesh V.", rating: 5, comment: "Telangana Natukodi Pulusu brings back real homestyle flavours. Ordering again next Friday!" },
      { author: "Keerthana S.", rating: 5, comment: "Paneer Tikka Biryani and Warm Gulab Jamun hit the spot. Smooth mobile checkout experience too." },
    ];
    for (let i = 0; i < demoReviews.length; i++) {
      const r = demoReviews[i];
      await prisma.review.create({
        data: {
          userId: customerList[i % customerList.length].id,
          menuItemId: menuItems[i % menuItems.length].id,
          authorName: r.author,
          rating: r.rating,
          comment: r.comment,
          isVerified: true,
          isDemo: true,
          isApproved: true,
        },
      });
    }
  }

  // 15. Seed 100 historical orders + 10 active orders (idempotent check)
  const existingOrders = await prisma.order.count();
  if (existingOrders === 0) {
    const now = Date.now();
    const activeStatuses = [
      "ORDER_PLACED",
      "ORDER_PLACED",
      "ORDER_CONFIRMED",
      "ORDER_CONFIRMED",
      "PREPARING_FOOD",
      "PREPARING_FOOD",
      "FOOD_READY",
      "FOOD_READY",
      "DELIVERY_PARTNER_ASSIGNED",
      "OUT_FOR_DELIVERY",
    ];

    const totalToCreate = 110;
    for (let i = 0; i < totalToCreate; i++) {
      const isActive = i >= 100;
      const idx = i + 1;
      const orderNumber = `CC-2026-${String(1000 + idx).padStart(4, "0")}`;
      const customer = i % 7 === 0 ? demoCustomer : customerList[i % customerList.length];
      const area = WARANGAL_AREAS[i % WARANGAL_AREAS.length];

      // Spread historical orders across the last 30 days
      const daysAgo = isActive ? 0 : Math.floor(((99 - i) / 100) * 29);
      const hourOffset = isActive ? (i - 100) * 6 : (12 + (i * 3) % 10) * 60 + (i * 11) % 60;
      const createdAt = isActive
        ? new Date(now - (10 - (i - 100)) * 7 * 60 * 1000)
        : new Date(now - daysAgo * 86400000 - (hourOffset % 600) * 60000);

      const status = isActive
        ? activeStatuses[i - 100]
        : i % 19 === 0
        ? "CANCELLED"
        : i % 37 === 0
        ? "REFUNDED"
        : "DELIVERED";

      const payMethod = i % 3 === 0 ? "COD" : "ONLINE";
      const payStatus =
        status === "REFUNDED"
          ? "REFUNDED"
          : status === "CANCELLED"
          ? payMethod === "ONLINE"
            ? "FAILED"
            : "PENDING"
          : payMethod === "ONLINE" || status === "DELIVERED"
          ? "PAID"
          : "PENDING";

      // Pick 2-4 deterministic dishes
      const itemCount = 2 + (i % 3);
      const lineItems = [];
      let subtotal = 0;
      for (let j = 0; j < itemCount; j++) {
        const dish = menuItems[(i * 5 + j * 3) % menuItems.length];
        const qty = 1 + ((i + j) % 2);
        const unit = dish.discountedPrice ?? dish.regularPrice;
        const lineTotal = unit * qty;
        subtotal += lineTotal;
        lineItems.push({
          menuItemId: dish.id,
          itemName: dish.name,
          isVeg: dish.isVeg,
          variationName: null,
          unitPrice: unit,
          quantity: qty,
          addonsJson: "[]",
          addonsTotal: 0,
          spiceLevel: dish.isVeg ? "Medium" : "Spicy",
          lineTotal,
        });
      }

      const discountAmount = i % 5 === 0 ? 100 : 0;
      const couponCode = discountAmount > 0 ? "FEAST15" : null;
      const deliveryFee = subtotal >= area.freeDeliveryThreshold ? 0 : area.baseDeliveryFee;
      const packagingFee = 20;
      const taxAmount = Math.round(((subtotal - discountAmount + packagingFee) * 5)) / 100;
      const grandTotal = Math.round((subtotal - discountAmount + deliveryFee + packagingFee + taxAmount) * 100) / 100;

      const order = await prisma.order.create({
        data: {
          orderNumber,
          userId: customer.id,
          deliveryAddressSnap: JSON.stringify({
            label: "Home",
            recipient: customer.name,
            phone: customer.phone || "9000000000",
            doorNo: `${1 + (i % 20)}-${2 + (i % 8)}-${100 + i} (Demo)`,
            street: "Main Road",
            area: area.name,
            city: "Warangal",
            state: "Telangana",
            pincode: area.pincodes[0],
          }),
          orderType: i % 11 === 0 ? "PICKUP" : "DELIVERY",
          status,
          priority: isActive && i >= 106 ? "HIGH" : "NORMAL",
          paymentMethod: payMethod,
          paymentStatus: payStatus,
          subtotal,
          discountAmount,
          couponCode,
          deliveryFee,
          packagingFee,
          taxAmount,
          grandTotal,
          estimatedPrepMins: 22,
          estimatedDeliveryMins: area.estimatedMins,
          deliveryAreaName: area.name,
          deliveryPincode: area.pincodes[0],
          isDemo: true,
          createdAt,
          deliveredAt: status === "DELIVERED" ? new Date(createdAt.getTime() + 38 * 60000) : null,
          cancelledAt: status === "CANCELLED" ? new Date(createdAt.getTime() + 5 * 60000) : null,
          cancelReason: status === "CANCELLED" ? "Customer requested cancellation (Demo)" : null,
          items: { create: lineItems },
          statusHistory: {
            create: [
              { status: "ORDER_PLACED", note: "Order received", actorName: customer.name, actorRole: "CUSTOMER", createdAt },
              ...(status !== "ORDER_PLACED"
                ? [{ status, note: `Current demo status: ${status.replaceAll("_", " ")}`, actorName: "System Seed", actorRole: "SUPER_ADMIN", createdAt: new Date(createdAt.getTime() + 5 * 60000) }]
                : []),
            ],
          },
          payments: {
            create: {
              provider: payMethod === "ONLINE" ? "DEMO" : "COD",
              method: payMethod === "ONLINE" ? (i % 2 === 0 ? "UPI" : "CARD") : "COD",
              status: payStatus === "PAID" ? "CAPTURED" : payStatus === "FAILED" ? "FAILED" : payStatus === "REFUNDED" ? "REFUNDED" : "PENDING",
              amount: grandTotal,
              providerOrderId: payMethod === "ONLINE" ? `demo_ord_${idx}` : null,
              providerPaymentId: payMethod === "ONLINE" && payStatus !== "FAILED" ? `demo_pay_${idx}` : null,
              createdAt,
            },
          },
        },
      });

      if (status === "REFUNDED") {
        await prisma.refund.create({
          data: {
            orderId: order.id,
            amount: grandTotal,
            reason: "Item unavailable during demo fulfillment",
            status: "PROCESSED",
            providerRefundId: `demo_rfnd_${idx}`,
            processedBy: adminUser.email,
            createdAt: new Date(createdAt.getTime() + 1800000),
          },
        });
      }

      // Add delivery booking for delivered & in-transit active orders
      if (["DELIVERED", "DELIVERY_PARTNER_ASSIGNED", "OUT_FOR_DELIVERY"].includes(status)) {
        const partner = partnerRecords[i % partnerRecords.length];
        await prisma.deliveryBooking.create({
          data: {
            orderId: order.id,
            partnerId: partner.id,
            externalId: `${partner.code}-${idx}`,
            selectionMode: i % 3 === 0 ? "LOWEST_COST" : i % 3 === 1 ? "FASTEST" : "BALANCED",
            status: status === "DELIVERED" ? "DELIVERED" : status === "OUT_FOR_DELIVERY" ? "OUT_FOR_DELIVERY" : "ASSIGNED",
            quotedCost: Math.round(partner.baseCost + 3.5 * partner.costPerKm),
            riderName: ["Ramesh Naik", "Suresh Babu", "Karthik Reddy"][i % 3],
            riderPhone: "90000 10112 (Demo)",
            vehicleNumber: `TS03 EV ${4400 + (i % 90)}`,
            trackingUrl: `/track/${order.orderNumber}`,
            currentLat: status === "OUT_FOR_DELIVERY" ? 17.9912 : 17.9784,
            currentLng: status === "OUT_FOR_DELIVERY" ? 79.578 : 79.5941,
            destLat: area.lat,
            destLng: area.lng,
            progressPct: status === "DELIVERED" ? 100 : status === "OUT_FOR_DELIVERY" ? 68 : 20,
            isSimulated: true,
            assignedAt: createdAt,
            deliveredAt: status === "DELIVERED" ? new Date(createdAt.getTime() + 38 * 60000) : null,
          },
        });
      }

      // Create simulated print jobs for accepted/preparing/ready active orders
      if (isActive && ["ORDER_CONFIRMED", "PREPARING_FOOD", "FOOD_READY", "DELIVERY_PARTNER_ASSIGNED", "OUT_FOR_DELIVERY"].includes(status)) {
        const kotCount = await prisma.printJob.count();
        await prisma.printJob.create({
          data: {
            orderId: order.id,
            kotNumber: `KOT-${String(1001 + kotCount).padStart(4, "0")}`,
            paperWidth: "80mm",
            printerTarget: "SIMULATED_KITCHEN_1",
            status: i === 103 ? "FAILED" : "PRINTED",
            isSimulated: true,
            errorMessage: i === 103 ? "Simulated thermal paper out — retry to clear." : null,
            payloadText: `==== CAPTION COOK ====\nKOT for ${order.orderNumber}\nItems: ${lineItems.map((l) => `${l.quantity}x ${l.itemName}`).join(", ")}\n[SIMULATED ESC/POS PREVIEW]`,
            printedBy: "SYSTEM_AUTO",
            printedAt: i === 103 ? null : createdAt,
          },
        });
      }

      // Add a handful of simulated notification logs
      if (isActive || i > 88) {
        await prisma.notificationLog.create({
          data: {
            orderId: order.id,
            channel: i % 2 === 0 ? "WHATSAPP" : "SMS",
            eventKey: status === "DELIVERED" ? "DELIVERED" : "ORDER_CONFIRMED",
            recipient: customer.phone || customer.email,
            messageBody: `Caption Cook update for ${order.orderNumber}: Status is ${status.replaceAll("_", " ")}. Total ₹${grandTotal}.`,
            status: "SIMULATED_SENT",
            isSimulated: true,
            createdAt,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        actorEmail: adminUser.email,
        actorRole: "SUPER_ADMIN",
        action: "SEED_DEMO_DATA",
        entity: "DATABASE",
        details: JSON.stringify({ items: menuItems.length, categories: CATEGORIES.length, orders: totalToCreate, customers: customerList.length }),
      },
    });
  }

  console.log(`Seed complete: ${CATEGORIES.length} categories, ${menuItems.length} menu items, ${customerList.length} customers.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
