import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: { forest: "#14213D", sand: "#F4EDE0", electric: "#FF6B5B", ink: "#14213D", muted: "#737D8D" },
    boxShadow: { soft: "0 18px 55px rgba(20,33,61,.09)" }
  }},
  plugins: []
};
export default config;
