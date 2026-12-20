import { renderToString } from 'react-dom/server';
import type { ReactEdgeRuntimeConfig } from "../../components/Types.ts";
import { WidgetComponent } from "./WidgetComponent.tsx";

export const renderHtml = (config: unknown, runtime: ReactEdgeRuntimeConfig, bootstrap: unknown): string => {
    return renderToString(
        <WidgetComponent contract={config} runtime={runtime} bootstrap={bootstrap} />
    );
};

export { loadRuntime } from './bootstrap';