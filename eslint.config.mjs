import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import jestPlugin from "eslint-plugin-jest";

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