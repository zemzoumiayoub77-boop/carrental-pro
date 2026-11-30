import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * RTL guard: physical left/right utilities break the Arabic layout.
 * Use logical ones instead: ms-/me-, ps-/pe-, start-/end-, text-start/text-end,
 * rounded-s/-e, border-s/-e.
 */
const PHYSICAL_DIRECTION =
  "/(^|\\s|:)-?(ml|mr|pl|pr|left|right|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|border-l|border-r|scroll-ml|scroll-mr)-|(^|\\s|:)(text-left|text-right|float-left|float-right)(\\s|$)/";

const rtlMessage =
  "Use logical Tailwind utilities (ms-/me-, ps-/pe-, start-/end-, text-start/text-end) so the layout mirrors in Arabic.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `JSXAttribute[name.name='className'] Literal[value=${PHYSICAL_DIRECTION}]`, message: rtlMessage },
        { selector: `JSXAttribute[name.name='className'] TemplateElement[value.raw=${PHYSICAL_DIRECTION}]`, message: rtlMessage },
        { selector: `CallExpression[callee.name=/^(cn|cva)$/] Literal[value=${PHYSICAL_DIRECTION}]`, message: rtlMessage },
      ],
      // The service-role client bypasses RLS: only *.server.ts modules may import it.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/supabase/admin",
              message: "Privileged client: import it only from a reviewed *.server.ts module.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.server.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "supabase/**"]),
]);

export default eslintConfig;
