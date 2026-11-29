import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import './LanguageSwitcher.css'

const LABELS = { el: "ΕΛ", en: "EN" };
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

//Navbar language switcher: shows only the current language; on hover/focus it expands to
//[current] ⇄ [other]. Clicking the other one (or the arrows) slides the two labels past each other,
//then switches the language - at that point the labels are already in their new places, so resetting
//the positions without a transition shows no jump. i18next saves the choice to localStorage ("lang").
export default function LanguageSwitcher() {
    const { t, i18n } = useTranslation();
    const current = i18n.resolvedLanguage === "en" ? "en" : "el";
    const other = current === "el" ? "en" : "el";

    const currentRef = useRef(null);
    const otherRef = useRef(null);
    const [shift, setShift] = useState(null); //px distance between the two labels while swapping

    const swap = () => {
        if (shift !== null) return;
        if (reducedMotion()) { i18n.changeLanguage(other); return; }
        setShift(otherRef.current.offsetLeft - currentRef.current.offsetLeft);
    };

    const finish = () => {
        i18n.changeLanguage(other);
        setShift(null);
        //drop the click's focus so the switcher can collapse once the mouse leaves
        if (!document.activeElement?.matches(":focus-visible")) document.activeElement?.blur();
    };

    const finishSwap = (event) => {
        if (event.propertyName !== "transform" || event.target !== currentRef.current) return;
        finish();
    };

    const swapping = shift !== null;

    //fallback: if transitionend never fires (e.g. interrupted), finish the swap anyway
    useEffect(() => {
        if (!swapping) return;
        const timer = setTimeout(finish, 500);
        return () => clearTimeout(timer);
        //finish only needs the latest render's values; re-run only when a swap starts/ends
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [swapping]);

    return (
        <div
            className={`language-switcher${swapping ? " swapping" : ""}`}
            role="group"
            aria-label={t("language.toggleLabel")}
            style={swapping ? { "--swap-shift": `${shift}px` } : undefined}
        >
            <button
                ref={currentRef}
                type="button"
                lang={current}
                className="language-switcher-current"
                aria-pressed="true"
                onTransitionEnd={finishSwap}
            >
                {LABELS[current]}
            </button>
            <span className="language-switcher-extra">
                {/*placeholder swap icon*/}
                <svg className="language-switcher-icon" aria-hidden="true" onClick={swap}
                     xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                    <path fillRule="evenodd" d="M1 11.5a.5.5 0 0 0 .5.5h11.793l-3.147 3.146a.5.5 0 0 0 .708.708l4-4a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 11H1.5a.5.5 0 0 0-.5.5m14-7a.5.5 0 0 1-.5.5H2.707l3.147 3.146a.5.5 0 1 1-.708.708l-4-4a.5.5 0 0 1 0-.708l4-4a.5.5 0 1 1 .708.708L2.707 4H14.5a.5.5 0 0 1 .5.5"/>
                </svg>
                <button
                    ref={otherRef}
                    type="button"
                    lang={other}
                    className="language-switcher-other"
                    aria-pressed="false"
                    onClick={swap}
                >
                    {LABELS[other]}
                </button>
            </span>
        </div>
    )
}
