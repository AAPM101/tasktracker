import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#dce8ff",
          500: "#3b5fe0",
          600: "#2e4bc0",
          700: "#24399a",
        },
      },
    },
  },
  plugins: [],
};

export default config;
