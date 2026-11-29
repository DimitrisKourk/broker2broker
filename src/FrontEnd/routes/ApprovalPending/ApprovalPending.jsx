import {useAuth} from "../../components/AuthContext/AuthContext";
import { useTranslation } from "react-i18next"
import '../UserLogin/UserLogin.css'
import './ApprovalPending.css'

//shown to role 0 users - right after registering, or on any later login until an admin reviews the request
function ApprovalPendingPage() {
    const auth = useAuth();
    const { t } = useTranslation();

    return (
        <div className="auth-form-page">
            <div className="auth-form-card">
                <h2>{t('pending.title')}</h2>
                <p className="auth-form-subtitle">
                    {t('pending.subtitle', {name: auth.user?.name, context: auth.user?.name ? 'name' : undefined})}
                </p>
                <p className="approval-pending-text">
                    {t('pending.text')}
                </p>

                <button type="button" className="auth-form-submit approval-pending-logout" onClick={() => auth.logOut()}>
                    {t('common.logOut')}
                </button>
            </div>
        </div>
    )
}

export default ApprovalPendingPage
