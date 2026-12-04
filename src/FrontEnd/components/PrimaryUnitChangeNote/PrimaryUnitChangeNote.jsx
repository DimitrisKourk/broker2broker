import { useTranslation } from "react-i18next"
import { CONTACT_EMAIL } from "../../utils/contact";
import './PrimaryUnitChangeNote.css'

//the broker's way to ask for a different primary regional unit until a request flow exists: only admins can
//change it (it decides which properties the broker sees), so this points them to us
function PrimaryUnitChangeNote() {
    const { t } = useTranslation();
    return (
        <p className="primary-unit-change-note">
            {t('myPlan.changeUnit')} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
    )
}

export default PrimaryUnitChangeNote
