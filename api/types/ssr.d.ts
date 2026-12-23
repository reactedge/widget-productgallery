import type { ReactElement } from "react";

export interface PreviewProps {
    contract: unknown;
    runtime?: {
        integrations: { magentoGraphql: { api: string } };
        context: { storeCode: string; sku: string };
    };
    bootstrap?: unknown;
}

export declare function WidgetComponent(props: PreviewProps): ReactElement;
