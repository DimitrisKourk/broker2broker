import {useEffect, useState} from "react";
import {useAuth} from "../../components/AuthContext/AuthContext";
import {apiFetch} from "../../utils/apiClient";
import SubscriptionPlans from "../../components/SubscriptionPlans/SubscriptionPlans";
import './NoActivePlan.css'

const CONTACT_EMAIL="contact@broker2broker.gr";

//shown to role -1 users - approved but never subscribed, or their plan has lapsed
function NoActivePlanPage() {
    const auth = useAuth();
    const [subscription,setSubscription]=useState(null);

    useEffect(()=>{
        apiFetch('/api/user/auth/login/check-subscription')
            .then(res=>setSubscription(res))
            .catch(err=>console.error(err));
    },[]);

    //a subscriptions row on a role -1 user means they had a plan that has since ended
    const lapsed = subscription && subscription.plan !== "none";

    return (
        <div className="main no-active-plan-page">
            <div className="no-active-plan-header">
                {lapsed ?
                    <>
                        <h2>Your plan has ended</h2>
                        <p className="no-active-plan-subtitle">
                            {auth.user?.name ? `${auth.user.name}, your` : "Your"} {subscription.plan} plan
                            {subscription.end ? ` ended on ${new Date(subscription.end).toLocaleDateString('el-GR')}` : " is no longer active"}.
                            Renew or pick a new plan below to regain access.
                        </p>
                    </>
                    :
                    <>
                        <h2>Choose a plan to get started</h2>
                        <p className="no-active-plan-subtitle">
                            Welcome{auth.user?.name ? `, ${auth.user.name}` : ""}! Your account has been approved. Pick a subscription plan below to unlock Broker2Broker.
                        </p>
                    </>}

                <p className="no-active-plan-text">
                    Questions about plans or payment? Contact us at <a className="no-active-plan-email" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </p>
            </div>

            <SubscriptionPlans/>
        </div>
    )
}

export default NoActivePlanPage
