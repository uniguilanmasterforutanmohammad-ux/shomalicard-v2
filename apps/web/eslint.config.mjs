import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      // The fetch/theme effects intentionally set loading state on mount;
      // this rule targets derived-state antipatterns we do not use here.
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default config;
