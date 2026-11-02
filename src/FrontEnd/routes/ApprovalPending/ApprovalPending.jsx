import {useAuth} from "../../components/AuthContext/AuthContext";
import '../UserLogin/UserLogin.css'
import './ApprovalPending.css'

//shown to role 0 users - right after registering, or on any later login until an admin reviews the request
function ApprovalPendingPage() {
    const auth = useAuth();

    return (
        <div className="auth-form-page">
            <div className="auth-form-card">
                <h2>Registration received</h2>
                <p className="auth-form-subtitle">
                    Thanks{auth.user?.name ? `, ${auth.user.name}` : ""}! Your registration request is pending review by an administrator.
                </p>
                <p className="approval-pending-text">
                    You'll get full access to Broker2Broker once your request has been approved. You can log out and check back later.
                </p>

                <button type="button" className="auth-form-submit approval-pending-logout" onClick={() => auth.logOut()}>
                    Log out
                </button>
            </div>
        </div>
    )
}

export default ApprovalPendingPage
