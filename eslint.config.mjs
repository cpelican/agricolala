import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import jestPlugin from "eslint-plugin-jest";
import jsxA11y from "eslint-plugin-jsx-a11y";

// Import boundary between the two sections: the vineyard and the Cantina (cellar).
const cellarFiles = [
    "app/*/(cantina)/**/*.{ts,tsx}",
    "components/cantina/**/*.{ts,tsx}",
    "lib/cantina/**/*.{ts,tsx}",
];
// Component folders both sections may use. Any other folder, new ones included, is vineyard-only.
const sharedComponentFolders = ["auth", "layout", "legal", "locale", "profile", "ui"];
const vineyardComponentFolders = readdirSync(new URL("./components", import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "cantina")
    .map((entry) => entry.name)
    .filter((name) => !sharedComponentFolders.includes(name));

export default defineConfig([globalIgnores([
    "**/node_modules/",
    "**/.next/",
    "**/.husky/",
    "**/out/",
    "**/build/",
    "**/dist/",
    "**/coverage/",
]), {
    extends: [...nextCoreWebVitals, ...nextTypescript],

    rules: {
        "@typescript-eslint/consistent-type-imports": ["error", {
            prefer: "type-imports",
            fixStyle: "inline-type-imports",
        }],
    },
}, {
    // Every accessibility rule, as an error: Next turns on only a few, as warnings.
    // The plugin is already loaded by Next's config, so only its rules are set here.
    files: ["**/*.tsx"],
    rules: {
        ...Object.fromEntries(
            Object.entries(jsxA11y.flatConfigs.strict.rules).map(([rule, setting]) => [
                rule,
                Array.isArray(setting) ? ["error", ...setting.slice(1)] : "error",
            ]),
        ),
        // Deprecated: wants a label both around and pointing at its field.
        // label-has-associated-control replaces it.
        "jsx-a11y/label-has-for": "off",
    },
}, {
    files: cellarFiles,
    rules: {
        "no-restricted-imports": ["error", {
            patterns: [{
                regex: `^(@/|(\\.\\.?/)+)(components/)?(${vineyardComponentFolders.join("|")})(/|$)`,
                message: "Cantina must not import agricolala's feature components. Use shared ones (components/ui, components/layout, …).",
            }, {
                regex: "^(@/lib/|(\\.\\./)+(lib/)?)actions(-|\\.|$)",
                message: "Cantina must not import agricolala's actions. Write cellar actions in lib/cantina; read vineyard data through lib/data-fetcher*.ts.",
            }, {
                regex: "(^|/)cached-data-(wrapper|context)$",
                message: "Cantina must not load agricolala's reference data (substances, diseases, products).",
            }, {
                regex: "/\\(app\\)/",
                message: "Cantina must not import agricolala's pages.",
            }],
        }],
    },
}, {
    files: ["{app,components,contexts,hooks,lib}/**/*.{ts,tsx}"],
    ignores: cellarFiles,
    rules: {
        "no-restricted-imports": ["error", {
            patterns: [{
                regex: "(^|/)(\\(cantina\\)|cantina)(/|$)",
                message: "Only cantina's own code may import cellar code (components/cantina, lib/cantina).",
            }],
        }],
    },
}, {
    files: ["**/*.test.ts", "**/*.spec.ts"],
    plugins: {
        jest: jestPlugin,
    },
    rules: {
        "jest/no-conditional-in-test": "error",
    },
}]);