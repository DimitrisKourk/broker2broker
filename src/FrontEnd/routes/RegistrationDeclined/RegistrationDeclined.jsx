import {useEffect, useState} from "react";
import {useAuth} from "../../components/AuthContext/AuthContext";
import {apiFetch} from "../../utils/apiClient";
import '../UserLogin/UserLogin.css'
import './RegistrationDeclined.css'

const CONTACT_EMAIL="contact@broker2broker.gr";

//shown to role -3 users - an admin declined their registration request
function RegistrationDeclinedPage() {
    const auth = useAuth();
    const [request,setRequest]=useState(null);

    useEffect(()=>{
        apiFetch('/api/user/registration-status')
            .then(res=>setRequest(res.request ?? null))
            .catch(err=>console.error(err));
    },[]);

    return (
        <div className="auth-form-page">
            <div className="auth-form-card">
                <h2>Registration declined</h2>
                <p className="auth-form-subtitle">
                    Sorry{auth.user?.name ? `, ${auth.user.name}` : ""}. Your registration request was not approved by an administrator.
                </p>

                {request?.decline_reason &&
                    <div className="registration-declined-reason">
                        <span className="registration-declined-reason-label">
                            Reason{request.decision_date ? ` · ${new Date(request.decision_date).toLocaleDateString('el-GR')}` : ""}
                        </span>
                        <p>{request.decline_reason}</p>
                    </div>}

                <p className="registration-declined-text">
                    Contact the Broker 2 Broker team for resolving the issue
                </p>
                <a className="registration-declined-email" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

                <button type="button" className="auth-form-submit registration-declined-logout" onClick={() => auth.logOut()}>
                    Log out
                </button>
            </div>
        </div>
    )
}

export default RegistrationDeclinedPage
