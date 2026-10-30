/** Exact categories from Arnab's finances (per the Personal Finance bot spec). */
export const EXPENSE_CATEGORIES: Record<string, string[]> = {
  Rent: ["Rent", "Electricity", "Maid", "Internet"],
  Food: ["Daily Food", "Extra Food", "Fruits and veggies", "Masala", "Water"],
  Health: ["Gym", "Doctor", "Check ups"],
  Items: ["Fashion", "Electric", "Household items"],
  Entertainment: ["Concert", "Trip", "Movies", "Netflix", "Others"],
  Supplements: ["Medicine", "Gym things", "Skin care things"],
  "For Simmi": ["Her Food", "Date with her", "Gifts for her", "Amazon"],
  Insurance: ["Term Life"],
  Loan: ["Personal loan EMI"],
  Education: [],
  Transport: [],
  Donation: [],
  "To Home": [],
  Investment: [],
  "Amazon Extra": [],
  Marathon: [],
};

export const INCOME_CATEGORIES: Record<string, string[]> = {
  Salary: [],
  "Course selling": [],
  Freelance: [],
  "Split payback": [],
  Refund: [],
  Interest: [],
  Gift: [],
  Other: [],
};

export const categoriesFor = (kind: "expense" | "income") =>
  kind === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

export const CATEGORY_EMOJI: Record<string, string> = {
  Rent: "🏠", Food: "🍛", Health: "🩺", Items: "🛍️", Entertainment: "🎬", Supplements: "💊",
  "For Simmi": "💝", Insurance: "🛡️", Loan: "🏦", Education: "📚", Transport: "🚇", Donation: "🤲",
  "To Home": "🏡", Investment: "📈", "Amazon Extra": "📦", Marathon: "🏃",
  Salary: "💼", "Course selling": "🎓", Freelance: "🧑‍💻", "Split payback": "🤝", Refund: "↩️",
  Interest: "🪙", Gift: "🎁", Other: "✨",
};

/** Expense categories / sub-categories treated as loan or debt repayment (case-insensitive). */
export const LOAN_CATEGORIES = ["loan", "emi", "debt", "loan repayment", "dad loan"];
export const LOAN_SUBCATEGORIES = ["personal loan emi", "emi", "interest", "foreclosure", "loan repayment"];
/** Recurring / fixed costs. There is no Fixed/Variable column, so this list defines it. */
export const FIXED_CATEGORIES = ["rent", "insurance", "loan"];
export const FIXED_SUBCATEGORIES = ["rent", "electricity", "maid", "internet", "netflix", "gym", "term life", "personal loan emi", "phone", "subscription"];

const has = (list: string[], v?: string) => !!v && list.includes(v.trim().toLowerCase());
export const isLoanExpense = (e: { category: string; subCategory?: string }) => has(LOAN_CATEGORIES, e.category) || has(LOAN_SUBCATEGORIES, e.subCategory);
export const isFixedExpense = (e: { category: string; subCategory?: string; name?: string }) =>
  has(FIXED_CATEGORIES, e.category) || has(FIXED_SUBCATEGORIES, e.subCategory) || /subscription/i.test(e.name ?? "");
