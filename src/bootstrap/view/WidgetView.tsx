import type { CSSProperties } from "react";
import type { PreviewProps } from "../../../api/types/ssr.js";
import { readPreviewConfig } from "../config/Config.ts";

export function WidgetView({ contract }: PreviewProps) {
    const { data: { images: tiles }, settings } = readPreviewConfig(contract);
    const first = tiles[0];
    if (!first) return null;

    if (settings.mode === "gallery" || tiles.length === 1) {
        return <img className="product-gallery__image" data-gallery-main src={first.src} alt={first.alt} />;
    }

    return (
        <div className="product-gallery__tile-grid" data-gallery-tiled
             style={{ "--gallery-max-columns": settings.maxColumns } as CSSProperties}>
            {tiles.map((tile, index) => (
                <img key={index} className="product-gallery__tile-image" data-gallery-tile
                     src={tile.src} alt={tile.alt} />
            ))}
        </div>
    );
}
