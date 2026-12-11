import { useTranslation } from "react-i18next";
import "./OsmCredit.css";

//the ODbL credit OSMF asks for next to OpenStreetMap data (the neighbourhood names); the full credits are on the About page
//inline: a <span> for running text (the site footer's line) instead of its own paragraph
export default function OsmCredit({className, inline=false}) {
    const { t } = useTranslation();
    const Tag=inline ? "span" : "p";
    return (
        <Tag className={className ? `osm-credit ${className}` : "osm-credit"}>
            {t('attribution.osmPrefix')}{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{t('attribution.osmLink')}</a>
        </Tag>
    )
}
