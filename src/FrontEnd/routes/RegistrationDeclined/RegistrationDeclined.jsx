import {useEffect, useState} from "react";
import { useTranslation } from "react-i18next"
import {useAuth} from "../../components/AuthContext/AuthContext";
import {apiFetch} from "../../utils/apiClient";
import {CONTACT_EMAIL} from "../../utils/contact";
import '../UserLogin/UserLogin.css'
import './RegistrationDeclined.css'

//shown to role -3 users - an admin declined their registration request
function RegistrationDeclinedPage() {
    const auth = useAuth();
    const { t } = useTranslation();
    const [request,setRequest]=useState(null);

    useEffect(()=>{
        apiFetch('/api/user/registration-status')
            .then(res=>setRequest(res.request ?? null))
            .catch(err=>console.error(err));
    },[]);

    return (
        <div className="auth-form-page">
            <div className="auth-form-card">
                <h2>{t('declined.title')}</h2>
                <p className="auth-form-subtitle">
                    {t('declined.subtitle', {name: auth.user?.name, context: auth.user?.name ? 'name' : undefined})}
                </p>

                {request?.decline_reason &&
                    <div className="registration-declined-reason">
                        <span className="registration-declined-reason-label">
                            {t('declined.reason')}{request.decision_date ? ` · ${new Date(request.decision_date).toLocaleDateString('el-GR')}` : ""}
                        </span>
                        <p>{request.decline_reason}</p>
                    </div>}

                <p className="registration-declined-text">
                    {t('declined.contact')}
                </p>
                <a className="registration-declined-email" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

                <button type="button" className="auth-form-submit registration-declined-logout" onClick={() => auth.logOut()}>
                    {t('common.logOut')}
                </button>
            </div>
        </div>
    )
}

export default RegistrationDeclinedPage
