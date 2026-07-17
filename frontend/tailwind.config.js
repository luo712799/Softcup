/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  // Prevent Tailwind from breaking Ant Design styles
  corePlugins: {
    preflight: false,
  },
}
