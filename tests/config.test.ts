import assert from "node:assert/strict";
import { test } from "node:test";
import contract from "../public/default.json" with { type: "json" };
import { readPreviewConfig, readWidgetConfig } from "../src/bootstrap/config/Config.ts";
import { renderHtml } from "../src/bootstrap/ssr/render.tsx";

const bootstrap = [{ src: "https://shop.example.test/current.jpg", alt: "Current product" }];
const runtime = {
    integrations: { magentoGraphql: { api: "https://shop.example.test/graphql" } },
    context: { storeCode: "default", sku: "test" },
};

test("preview renders only contract images without runtime services", () => {
    const preview = readPreviewConfig(contract);
    assert.ok(Object.isFrozen(preview));
    assert.deepEqual(preview, contract);
    const html = renderHtml(contract);
    assert.match(html, /reactedge-productgallery/);
    assert.match(html, /data-gallery-tiled/);
    assert.match(html, /wj12-blue_main_1.jpg/);
    assert.equal(renderHtml(contract, runtime, bootstrap), html);
    const gallery = renderHtml({ ...contract, settings: { mode: "gallery" } });
    assert.match(gallery, /data-gallery-main/);
    assert.doesNotMatch(gallery, /wj12-blue_back_1.jpg/);
    assert.doesNotMatch(renderHtml({ ...contract, data: { images: [] } }), /<img/);
});

test("both readers reject malformed contract images even with valid bootstrap data", () => {
    const invalid = { ...contract, data: { images: [{ src: "invalid", alt: "" }] } };
    assert.throws(() => readPreviewConfig(invalid));
    assert.throws(() => readWidgetConfig(invalid, bootstrap, runtime));
});

test("browser validates host images and requires Magento runtime configuration", () => {
    const config = readWidgetConfig(contract, bootstrap, runtime);
    assert.ok(Object.isFrozen(config));
    assert.deepEqual(config.tiles, bootstrap);
    assert.deepEqual(config.runtime, runtime.context);
    assert.deepEqual(config.integrations, runtime.integrations);
    assert.throws(() => readWidgetConfig(contract, [{}], runtime));
    assert.throws(() => readWidgetConfig(contract, bootstrap, { ...runtime, integrations: {} }));
    assert.throws(() => readWidgetConfig(contract, bootstrap, {
        ...runtime, integrations: { magentoGraphql: { api: "invalid" } },
    }));
});
