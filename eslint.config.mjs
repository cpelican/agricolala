import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import jestPlugin from "eslint-plugin-jest";

// Import boundary between the two apps: agricolala (vineyard) and cantinanana (cellar).
const cellarFiles = [
    "app/*/(cantinanana)/**/*.{ts,tsx}",
    "components/cantinanana/**/*.{ts,tsx}",
    "lib/cantinanana/**/*.{ts,tsx}",
];
// Component folders both apps may use. Any other folder, new ones included, is vineyard-only.
const sharedComponentFolders = ["auth", "layout", "legal", "locale", "profile", "ui"];
const vineyardComponentFolders = readdirSync(new URL("./components", import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "cantinanana")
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
                message: "Cantinanana must not import agricolala's feature components. Use shared ones (components/ui, components/layout, …).",
            }, {
                regex: "^(@/lib/|(\\.\\./)+(lib/)?)actions(-|\\.|$)",
                message: "Cantinanana must not import agricolala's actions. Write cellar actions in lib/cantinanana; read vineyard data through lib/data-fetcher*.ts.",
            }, {
                regex: "(^|/)cached-data-(wrapper|context)$",
                message: "Cantinanana must not load agricolala's reference data (substances, diseases, products).",
            }, {
                regex: "/\\(app\\)/",
                message: "Cantinanana must not import agricolala's pages.",
            }],
        }],
    },
}, {
    files: ["{app,components,contexts,hooks,lib}/**/*.{ts,tsx}"],
    ignores: cellarFiles,
    rules: {
        "no-restricted-imports": ["error", {
            patterns: [{
                regex: "(^|/)(\\(cantinanana\\)|cantinanana)(/|$)",
                message: "Only cantinanana's own code may import cellar code (components/cantinanana, lib/cantinanana).",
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