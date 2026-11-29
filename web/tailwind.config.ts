import type { Config } from "tailwindcss";

// 디자인방향_마켓데스크.md 의 토큰(Falcon 톤).
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: "#F4F6FB", deep: "#EEF1F8" },
        card: "#FFFFFF",
        primary: { DEFAULT: "#2D5BFF", light: "#5B8DEF" },
        ink: { DEFAULT: "#1D2333", sub: "#5A6377", muted: "#8A93A8" },
        line: "#E4E8F2",
        success: { bg: "#E3F8EC", text: "#16A34A" },
        // 홈 상단 지표 띠(데이터 데스크)
        term: { DEFAULT: "#0F1730", line: "#24305A", ink: "#DCE3F7", muted: "#8E9AC2" },
      },
      borderRadius: { card: "18px" },
      boxShadow: { card: "0 10px 30px rgba(20,30,60,.06)" },
      fontFamily: {
        sans: ["Pretendard", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
