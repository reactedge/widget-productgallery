import { renderToString } from 'react-dom/server';
import type { ReactEdgeRuntimeConfig } from "../../components/Types.ts";
import { WidgetComponent } from "./WidgetComponent.tsx";

export const renderHtml: (
    config: unknown,
    runtime?: ReactEdgeRuntimeConfig,
    bootstrap?: unknown
) => string = (config) => {
    return renderToString(
        <WidgetComponent contract={config} />
    );
};

export { loadRuntime } from './bootstrap';
