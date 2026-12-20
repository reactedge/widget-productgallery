import type { PreviewProps } from "../../../api/types/ssr.js";
import { WIDGET_ID } from "../config/Config.ts";
import { WidgetView } from "../view/WidgetView.tsx";

export function WidgetComponent(props: PreviewProps) {
    return (
        <div data-reactedge-ssr className={`reactedge-${WIDGET_ID}`}>
            <WidgetView {...props} />
        </div>
    );
}
