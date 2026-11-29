import { useTranslation } from "react-i18next"
import './LanguageToggle.css'

const LABELS = { el: "ΕΛ", en: "EN" };

//ΕΛ | EN switch; i18next saves the choice to localStorage ("lang") so it survives reloads
export default function LanguageToggle() {
    const { t, i18n } = useTranslation();
    const current = i18n.resolvedLanguage;

    return (
        <div className="language-toggle" role="group" aria-label={t("language.toggleLabel")}>
            {Object.entries(LABELS).map(([lng, label]) => (
                <button
                    key={lng}
                    type="button"
                    lang={lng}
                    className={current === lng ? "active" : ""}
                    aria-pressed={current === lng}
                    onClick={() => i18n.changeLanguage(lng)}
                >
                    {label}
                </button>
            ))}
        </div>
    )
}
