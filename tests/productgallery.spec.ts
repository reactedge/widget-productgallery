import {expect, test as base, type Locator, type Page} from "@playwright/test";
import contract from "../public/default.json" with {type: "json"};

const images = ["Front", "Side", "Back"].map(alt => ({
    src: `https://media.example.test/${alt}.svg`, alt,
}));
const purple = "https://media.example.test/Purple.svg";
const blue = "https://media.example.test/Blue.svg";
const sources = images.map(image => image.src);
const sku = "WJ12";
type Layout = "tile" | "gallery";
const test = base.extend<{layout: Layout; count: number}>({
    layout: ["tile", {option: true}],
    count: [3, {option: true}],
});

let widget: Locator;
let tiles: Locator;
let thumbnails: Locator;
let main: Locator;
let zoom: Locator;
let enlarged: Locator;

async function load(page: Page, mode: Layout, maxColumns = 2) {
    const settings = mode === "tile" ? {mode, maxColumns} : {mode};
    await page.route("**/default.json*", route => route.fulfill({json: {...contract, settings}}), {times: 1});
    await page.goto("/?reactedge_debug=eager");
    await expect(widget).toBeVisible();
    await expect(widget.locator("img").first()).toBeVisible();
}

test.beforeEach(async ({page, layout, count}) => {
    await page.route("**/data.json*", route => route.fulfill({json: images.slice(0, count)}));
    await page.route("**/reactedge-runtime.json*", route => route.fulfill({json: {
        integrations: {magentoGraphql: {api: "https://shop.example.test/graphql"}},
        context: {sku, storeCode: "default"},
    }}));
    await page.route("https://media.example.test/**", route => {
        const label = new URL(route.request().url()).pathname.slice(1, -4);
        return route.fulfill({
            contentType: "image/svg+xml",
            body: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600">
                <rect width="100%" height="100%" fill="${label === "Purple" ? "purple" : "navy"}"/>
                <text x="100" y="300" fill="white" font-size="80">${label}</text>
            </svg>`,
        });
    });
    await page.route("**/graphql", route => {
        const {variables} = route.request().postDataJSON();
        const variant = variables.value === "57" ? {url: purple, label: "Purple"} : {url: blue, label: "Blue"};
        const items = variables.value === "unknown" ? [] : [{
            sku, galleryByAttribute: [{...variant, position: 1, disabled: false}],
        }];
        return route.fulfill({json: {data: {products: {items}}}});
    });
    widget = page.locator("productgallery-widget").first();
    tiles = widget.locator("[data-gallery-tile]");
    thumbnails = widget.locator("[data-gallery-thumb]");
    main = widget.locator("[data-gallery-zoom-trigger] img");
    zoom = widget.getByRole("dialog");
    enlarged = zoom.getByRole("img");
    await load(page, layout);
});

function thumbnail(number: number) {
    return widget.getByRole("button", {name: "View image " + number, exact: true});
}

async function expectImages(locator: Locator, expected: string[]) {
    await expect(locator).toHaveCount(expected.length);
    for (const [index, src] of expected.entries()) {
        const image = locator.nth(index);
        await expect(image).toHaveAttribute("src", src);
        await expect(image).toBeVisible();
        await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
}

async function selectColour(page: Page, value: string) {
    const response = page.waitForResponse("**/graphql", {timeout: 5000});
    await page.evaluate(selected => {
        window.dispatchEvent(new CustomEvent("reactedge:signal", {
            detail: {type: "product_attribute_changed", code: "color", value: selected},
        }));
    }, value);
    const lookup = await response;
    expect(lookup.request().postDataJSON().variables).toEqual({sku, code: "color", value});
    await lookup.finished();
}

test("Display the product images supplied by the host website in their original order.", async ({page}) => {
    await expectImages(tiles, sources);
    await load(page, "gallery");
    await expectImages(thumbnails, sources);
});

test.describe("One image", () => {
    test.use({count: 1});

    test("Display a single product image without gallery navigation when only one image is available.", async ({page}) => {
        for (const mode of ["tile", "gallery"] as const) {
            if (mode === "gallery") await load(page, mode);
            await expectImages(widget.locator("img"), sources.slice(0, 1));
            await expect(widget.getByRole("button", {name: /Next image|Previous image|View image/})).toHaveCount(0);
            await main.click();
            await expect(enlarged).toHaveAttribute("src", sources[0]!);
            await expect(zoom.getByRole("button", {name: /Next image|Previous image/})).toHaveCount(0);
            await zoom.getByRole("button", {name: "Close image zoom"}).click();
            await expect(zoom).toBeHidden();
        }
    });
});

test.describe("Thumbnail navigation", () => {
    test.use({layout: "gallery"});

    test("Display a main product image and selectable thumbnails when the gallery mode is configured.", async () => {
        await expect(main).toBeVisible();
        expect(sources).toContain(await main.getAttribute("src"));
        await expectImages(thumbnails, sources);
        for (const index of images.keys()) await expect(thumbnail(index + 1)).toBeEnabled();
    });

    test("Allow visitors to select a thumbnail to display its corresponding product image.", async () => {
        for (const [index, image] of images.entries()) {
            await thumbnail(index + 1).click();
            await expect(main).toHaveAttribute("src", image.src);
            await expect(main).toHaveAttribute("alt", image.alt);
        }
    });

    test("Indicate which thumbnail corresponds to the currently displayed product image.", async () => {
        const current = widget.locator('button[aria-current="true"] img');
        await expect(current).toHaveAttribute("src", (await main.getAttribute("src"))!);
        for (const number of [2, 1]) {
            await thumbnail(number).click();
            await expect(current).toHaveCount(1);
            await expect(thumbnail(number)).toHaveAttribute("aria-current", "true");
            await expect(current).toHaveAttribute("src", (await main.getAttribute("src"))!);
        }
    });
});

async function tileColumns() {
    return tiles.evaluateAll(nodes => new Set(nodes.map(node => Math.round(node.getBoundingClientRect().left))).size);
}

test("Display product images in a tiled layout when the tile mode is configured.", async () => {
    await expect(widget.locator("[data-gallery-tiled]")).toBeVisible();
    await expectImages(tiles, sources);
    await expect(thumbnails).toHaveCount(0);
    await expect(main).toHaveCount(0);
});

test("Allow integrators to configure a maximum of one or two columns in tiled mode.", async ({page}) => {
    await page.setViewportSize({width: 1200, height: 900});
    await expectImages(tiles, sources);
    await expect.poll(tileColumns).toBe(2);
    await load(page, "tile", 1);
    await expectImages(tiles, sources);
    await expect.poll(tileColumns).toBe(1);
});

test("Allow visitors to enlarge a product image by selecting it.", async ({page}) => {
    await tiles.nth(1).click();
    await expect(tiles).toHaveCount(0);
    await expect(enlarged).toHaveAttribute("src", sources[1]!);
    await zoom.getByRole("button", {name: "Zoom in"}).click();
    await expect(zoom.locator("[data-imagezoom-scale]")).toHaveText("150%");
    await load(page, "gallery");
    await thumbnail(2).click();
    await main.click();
    await expect(enlarged).toHaveAttribute("src", sources[1]!);
    await expect(enlarged).toBeVisible();
});

test("Allow visitors to navigate to the next product image while viewing enlarged images.", async () => {
    await tiles.first().click();
    await expect(enlarged).toHaveAttribute("src", sources[0]!);
    await zoom.getByRole("button", {name: "Zoom in"}).click();
    await expect(zoom.locator("[data-imagezoom-scale]")).toHaveText("150%");
    await zoom.getByRole("button", {name: "Next image"}).click();
    await expect(enlarged).toHaveAttribute("src", sources[1]!);
    await expect(zoom.locator("[data-imagezoom-scale]")).toHaveText("100%");
});

test("Allow visitors to navigate to the previous product image while viewing enlarged images.", async () => {
    await tiles.last().click();
    await expect(enlarged).toHaveAttribute("src", sources[2]!);
    await zoom.getByRole("button", {name: "Previous image"}).click();
    await expect(enlarged).toHaveAttribute("src", sources[1]!);
});

test("Allow visitors to close the enlarged image and return to the configured gallery layout.", async ({page}) => {
    await tiles.first().click();
    await zoom.getByRole("button", {name: "Close image zoom"}).click();
    await expect(zoom).toBeHidden();
    await expectImages(tiles, sources);
    await load(page, "gallery");
    await thumbnail(2).click();
    await main.click();
    await expect(zoom).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(zoom).toBeHidden();
    await expect(main).toHaveAttribute("src", sources[1]!);
    await expectImages(thumbnails, sources);
});

test("Update the gallery with the corresponding product image when visitors select a configurable product attribute.", async ({page}) => {
    await selectColour(page, "57");
    await expect(tiles.last()).toHaveAttribute("src", purple);
    await expect(tiles.last()).toBeVisible();
    await load(page, "gallery");
    await selectColour(page, "50");
    await expect(main).toHaveAttribute("src", blue);
    await expect(main).toHaveAttribute("alt", "Blue");
});

test("Preserve the existing product images when displaying an image associated with a configurable product selection.", async ({page}) => {
    await selectColour(page, "unknown");
    await expectImages(tiles, sources);
    await selectColour(page, "57");
    await expectImages(tiles, [...sources, purple]);
    await load(page, "gallery");
    await selectColour(page, "50");
    await expectImages(thumbnails, [...sources, blue]);
    await thumbnail(1).click();
    await expect(main).toHaveAttribute("src", sources[0]!);
});
