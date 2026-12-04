import {useEffect, useState} from "react";
import { useTranslation } from "react-i18next"
import {useAuth} from "../../components/AuthContext/AuthContext";
import {apiFetch} from "../../utils/apiClient";
import {CONTACT_EMAIL} from "../../utils/contact";
import SubscriptionPlans from "../../components/SubscriptionPlans/SubscriptionPlans";
import './NoActivePlan.css'

//shown to role -1 users - approved but never subscribed, or their plan has lapsed
function NoActivePlanPage() {
    const auth = useAuth();
    const { t } = useTranslation();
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
                        <h2>{t('noPlan.lapsedTitle')}</h2>
                        <p className="no-active-plan-subtitle">
                            {t('noPlan.lapsedSubtitle', {
                                name: auth.user?.name,
                                context: auth.user?.name ? 'name' : undefined,
                                plan: subscription.plan,
                                status: subscription.end
                                    ? t('noPlan.endedOn', {date: new Date(subscription.end).toLocaleDateString('el-GR')})
                                    : t('noPlan.noLongerActive'),
                            })}
                        </p>
                    </>
                    :
                    <>
                        <h2>{t('noPlan.chooseTitle')}</h2>
                        <p className="no-active-plan-subtitle">
                            {t('noPlan.welcome', {name: auth.user?.name, context: auth.user?.name ? 'name' : undefined})}
                        </p>
                    </>}

                <p className="no-active-plan-text">
                    {t('noPlan.contact')} <a className="no-active-plan-email" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </p>
            </div>

            <SubscriptionPlans/>
        </div>
    )
}

export default NoActivePlanPage
