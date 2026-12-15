import "./CloseWindow.css"
import { useTranslation } from "react-i18next";
const CloseWindowX = ({onClose}) => {
    const { t } = useTranslation();
    return (
        <div className={"close-window-wrapper"}>
            {/* a real button so it's reachable with Tab and fires on Enter/Space; type="button" so it never submits a surrounding form */}
            <button type="button" className="close-window-button" onClick={onClose} aria-label={t('common.close')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                    <path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8z"/>
                </svg>
            </button>
        </div>
    );
}
export default CloseWindowX;
