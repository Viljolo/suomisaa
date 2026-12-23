import { setLanguageForTests } from "./runtime";

// Existing copy and format assertions are Finnish. Pin the language so the
// device locale of the test runner cannot flip them to English.
setLanguageForTests("fi");
