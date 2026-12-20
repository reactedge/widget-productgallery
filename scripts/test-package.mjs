import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { WidgetComponent } from "../dist/npm/ssr.js";

const id = checkNpmPackage({ css: true });
const contract = JSON.parse(readFileSync("public/default.json", "utf8"));
const runtime = {
  "integrations": {
    "magentoGraphql": {
      "api": "https://example.test/graphql"
    }
  },
  "context": {
    "storeCode": "default",
    "sku": "test"
  }
};
const bootstrap = JSON.parse(readFileSync("public/data.json", "utf8"));
const html = renderToStaticMarkup(createElement(WidgetComponent, { contract, runtime, bootstrap }));
assert.ok(html.includes(`reactedge-${id}`));
assert.ok(html.includes("wj12-blue_main_1.jpg"));
assert.doesNotMatch(html, /data-reactedge-ssr/);
