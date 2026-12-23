import {type WidgetConfig} from "../../components/Types.ts";
import type {WidgetActivity} from "@reactedge/framework/activity";
import {parseConfig, type SchemaWidgetConfig, WidgetConfigSchema} from "./ConfigSchema.ts";
import {parseRuntimeConfig, type SchemaRuntimeConfig} from "./ConfigSchemaRuntime.ts";

export const WIDGET_ID = 'productgallery';

export function readPreviewConfig(contract: unknown): Readonly<SchemaWidgetConfig> {
    return Object.freeze(parseConfig(contract));
}

/** The browser uses the current product's images in place of the preview images. */
export function readWidgetConfig(
    contract: unknown,
    bootstrap: unknown,
    runtime: unknown,
    activity?: WidgetActivity
): WidgetConfig {
    try {
        const parsedContract = parseConfig(contract);
        const data = WidgetConfigSchema.shape.data.parse({images: bootstrap});
        const parsedRuntime = parseRuntimeConfig(runtime);
        const resolved = resolveConfig({...parsedContract, data}, parsedRuntime);

        activity?.log(
            'bootstrap',
            'Config resolved',
            resolved
        );

        return Object.freeze(resolved);

    } catch (e) {
        activity?.log(
            'bootstrap',
            'Invalid widget contract',
            e instanceof Error? e.message: e,
            'error'
        );

        throw e;
    }
}

export function resolveConfig(
    widget: SchemaWidgetConfig,
    runtime: SchemaRuntimeConfig
): WidgetConfig {
    return {
        tiles: widget.data.images,
        settings: widget.settings,
        runtime: {
            storeCode: runtime.context.storeCode,
            sku: runtime.context.sku
        },
        integrations: {
            magentoGraphql: runtime.integrations.magentoGraphql
        }
    };
}
